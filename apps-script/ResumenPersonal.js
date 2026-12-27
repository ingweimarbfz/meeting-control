/**
 * Dashboard, avisos y correo semanal de Talento Humano. Todo sale de los mismos pendientes y se
 * limita a los equipos que alcanza cada usuario. Solo cuentan las personas activas.
 */
const MAXIMO_EN_CORREO = 40;
const DIAS_PARA_SALIR = 15;

const enPalabras = (cantidad, uno, varios) => cantidad + ' ' + (cantidad === 1 ? uno : varios);
const fechaEscrita = (fecha) => fecha.split('-').reverse().join('/');

/** Lo que hay que resolver de una persona, con lo vencido marcado como urgente. `vence` va vacío si no hay fecha. */
function pendientesDe(persona) {
  const base = { personaId: persona.id, persona: persona.nombres + ' ' + persona.apellidos, jefeId: persona.jefeId };
  const pendientes = [];
  const agregar = (tipo, clave, texto, urgente, vence) =>
    pendientes.push(Object.assign({ id: tipo + '-' + clave, tipo, texto, urgente, vence: vence || '' }, base));
  const conFecha = (estado, vence) => (estado === 'vencido' ? 'venció el ' : 'vence el ') + fechaEscrita(vence);

  const { contrato } = persona;
  if (contrato.estado === 'sin_contrato') agregar('contrato', persona.id + '-sin', 'No tiene contrato registrado', true);
  if (contrato.estado === 'vencido' || contrato.estado === 'por_vencer') {
    agregar('contrato', contrato.id + '-' + contrato.estado + '-' + contrato.termina, 'El contrato ' + conFecha(contrato.estado, contrato.termina), contrato.estado === 'vencido', contrato.termina);
  }
  const exigidos = {};
  persona.cumplimiento.requisitos.forEach((requisito) => { exigidos[requisito.id] = requisito; });
  persona.soportes
    .filter((soporte) => !soporte.reemplazado && soporte.estado !== 'vigente')
    // Un requisito que su cargo ya no pide no se renueva.
    .filter((soporte) => !soporte.requisitoId || exigidos[soporte.requisitoId])
    .forEach((soporte) => {
      const opcional = !soporte.requisitoId || !exigidos[soporte.requisitoId].obligatorio;
      agregar('soporte', soporte.id + '-' + soporte.estado + '-' + soporte.vence, soporte.nombre + ' ' + conFecha(soporte.estado, soporte.vence), soporte.estado === 'vencido' && !opcional, soporte.vence);
    });
  const faltan = persona.cumplimiento.requisitos.filter((requisito) => requisito.obligatorio && requisito.estado === 'faltante');
  if (faltan.length) {
    agregar('requisito', persona.id + '-' + faltan.map(({ id }) => id.slice(0, 8)).sort().join(''), faltan.length > 2
      ? 'Faltan ' + faltan.length + ' requisitos obligatorios'
      : 'Falta ' + faltan.map(({ nombre }) => nombre).join(' y '), true);
  }
  if (!chequeoAlDia(persona.chequeos)) {
    const [ultimo] = persona.chequeos;
    agregar('chequeo', ultimo ? ultimo.id : persona.id + '-sin', ultimo ? 'La última lista de chequeo tiene más de un año' : 'No tiene lista de chequeo', false);
  }
  const { saldo, proximas } = persona.vacaciones;
  if (saldo >= DIAS_POR_ANIO) {
    const periodos = Math.floor(saldo / DIAS_POR_ANIO);
    agregar('vacaciones', persona.id + '-' + periodos, 'Acumula ' + Math.floor(saldo) + ' días de vacaciones', periodos > 1);
  }
  if (proximas && proximas <= sumarDias(hoyEnColombia(), DIAS_PARA_SALIR)) {
    agregar('vacaciones', persona.id + '-' + proximas, 'Sale a vacaciones el ' + fechaEscrita(proximas), false, proximas);
  }
  return pendientes;
}

/** Primero lo urgente y, dentro de cada grupo, lo que venció o vence antes. */
const porUrgencia = (a, b) => b.urgente - a.urgente || (a.vence || '9').localeCompare(b.vence || '9') || a.persona.localeCompare(b.persona);

function personasDe(usuario) {
  const vinculacion = leerVinculacion();
  return leerFilas('Personal').filter((fila) => alcanzaEquipo(usuario, fila.jefe_id)).map((fila) => trabajadorCompleto(fila, vinculacion));
}

function verResumenPersonal(usuario) {
  const todas = personasDe(usuario);
  const activas = todas.filter((persona) => persona.estado === 'Activo');
  const pendientes = activas.flatMap(pendientesDe).sort(porUrgencia);
  const agrupar = (nombreHoja, columna) => {
    const nombres = nombresPorId(leerFilas(nombreHoja));
    const grupos = {};
    activas.forEach((persona) => { (grupos[persona[columna]] = grupos[persona[columna]] || []).push(persona); });
    return Object.keys(grupos).map((id) => ({
      id, nombre: nombres[id] || 'Sin definir', personas: grupos[id].length, cumplimiento: promedioDeCumplimiento(grupos[id]),
    })).sort((a, b) => b.personas - a.personas || a.nombre.localeCompare(b.nombre));
  };
  return {
    activas: activas.length,
    inactivas: todas.length - activas.length,
    completas: activas.filter((persona) => persona.cumplimiento.porcentaje === 100).length,
    cumplimiento: promedioDeCumplimiento(activas),
    // Personas por el estado de su contrato y por su tipo.
    contratos: contar(activas, (persona) => persona.contrato.estado),
    tipos: contar(activas, (persona) => persona.contrato.tipo || 'Sin contrato'),
    soportesPorVencer: pendientes.filter(({ tipo, vence }) => tipo === 'soporte' && vence >= hoyEnColombia()).length,
    soportesVencidos: pendientes.filter(({ tipo, vence }) => tipo === 'soporte' && vence < hoyEnColombia()).length,
    requisitosFaltantes: activas.reduce((suma, { cumplimiento }) =>
      suma + cumplimiento.requisitos.filter(({ obligatorio, estado }) => obligatorio && estado === 'faltante').length, 0),
    sinChequeo: activas.filter(({ chequeos }) => !chequeoAlDia(chequeos)).length,
    // Solo quienes tienen contrato laboral, primero el que más acumula.
    vacaciones: activas.filter(({ vacaciones }) => vacaciones.aplica)
      .map(({ id, nombres, apellidos, vacaciones }) => ({ id, nombre: nombres + ' ' + apellidos, saldo: vacaciones.saldo, proximas: vacaciones.proximas }))
      .sort((a, b) => b.saldo - a.saldo),
    cargos: agrupar('Cargos', 'cargoId'),
    jefes: agrupar('Jefes', 'jefeId'),
    pendientes,
  };
}

function promedioDeCumplimiento(personas) {
  if (!personas.length) return 0;
  return Math.floor(personas.reduce((suma, { cumplimiento }) => suma + cumplimiento.porcentaje, 0) / personas.length);
}

/** El id cambia cuando algo pasa de por vencer a vencido o falta otro requisito, y la campana lo muestra de nuevo. */
function verAvisosPersonal(usuario) {
  const avisos = personasDe(usuario)
    .filter((persona) => persona.estado === 'Activo')
    .flatMap((persona) => pendientesDe(persona).map((pendiente) => Object.assign(pendiente, {
      // Desde cuándo hay que atenderlo: el vencimiento, el comienzo del aviso o el último cambio de la ficha.
      desde: !pendiente.vence ? persona.actualizadoEn.slice(0, 10)
        : pendiente.vence < hoyEnColombia() ? pendiente.vence : sumarDias(pendiente.vence, -DIAS_DE_AVISO),
    })))
    .sort((a, b) => b.desde.localeCompare(a.desde) || porUrgencia(a, b))
    .map(({ id, tipo, texto, urgente, desde, persona, personaId }) => ({ id, tipo, titulo: persona, mensaje: texto, urgente, fecha: desde, personaId }));
  return { total: avisos.length, avisos: avisos.slice(0, MAXIMO_AVISOS) };
}

/**
 * La ejecuta un activador semanal, que se crea a mano en el editor (ver README). Escribe a cada usuario
 * que puede ver las hojas de vida, solo con lo de sus equipos y solo si hay pendientes.
 */
function enviarResumenPersonal() {
  const marca = configuracionVigente();
  if (!marca.correoPersonal) return;
  const sitio = PropertiesService.getScriptProperties().getProperty('SITIO_WEB');
  leerFilas('Administradores')
    .filter((fila) => String(fila.activo).toLowerCase() === 'si' && permisosDe(fila).personal)
    .forEach((fila) => {
      const pendientes = personasDe({ equipos: equiposDe(fila) })
        .filter((persona) => persona.estado === 'Activo').flatMap(pendientesDe).sort(porUrgencia);
      if (!pendientes.length) return;
      if (MailApp.getRemainingDailyQuota() < 1) {
        console.error('Sin cupo de correos para el resumen de personal.');
        return;
      }
      try {
        MailApp.sendEmail(crearResumenPersonal(fila, pendientes, marca, sitio));
      } catch (error) {
        // Una dirección que falla no deja a los demás sin su resumen.
        console.error(error.stack || error);
      }
    });
}

function crearResumenPersonal(usuario, pendientes, marca, sitio) {
  const urgentes = pendientes.filter(({ urgente }) => urgente).length;
  const resumen = enPalabras(pendientes.length, 'pendiente', 'pendientes') + (urgentes ? ', ' + enPalabras(urgentes, 'urgente', 'urgentes') : '');
  const visibles = pendientes.slice(0, MAXIMO_EN_CORREO);
  const demas = pendientes.length > visibles.length ? 'Y ' + (pendientes.length - visibles.length) + ' más en el panel.' : '';
  const enlace = sitio ? sitio + '#/admin/personal' : '';
  const pie = 'Recibes este correo porque puedes ver las hojas de vida. Un administrador lo apaga en Configuración.';
  const mensaje = {
    to: usuario.correo,
    name: marca.nombre,
    subject: 'Talento Humano: ' + resumen,
    body: [
      'Talento Humano: ' + resumen + '.',
      visibles.map(({ persona, texto, urgente }) => '- ' + persona + ': ' + texto + (urgente ? ' (urgente)' : '')).join('\n'),
      demas, enlace, pie,
    ].filter(Boolean).join('\n\n'),
    htmlBody: htmlResumenPersonal({ resumen, visibles, demas, enlace, pie, marca }),
  };
  if (marca.logo) mensaje.inlineImages = { logo: imagenDelLogo(marca.logo) };
  if (marca.correoDatos) mensaje.replyTo = marca.correoDatos;
  return mensaje;
}

function htmlResumenPersonal({ resumen, visibles, demas, enlace, pie, marca }) {
  const e = escaparHtml;
  const letra = "font-family:Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
  const tabla = 'table role="presentation" width="100%" cellpadding="0" cellspacing="0"';
  const fila = ({ persona, texto, urgente }) => `<tr><td style="${letra}padding:12px 0;border-bottom:1px solid #E5E7EB;font-size:14px;line-height:21px;color:#374151;">
      <strong style="color:#111827;">${e(persona)}</strong>${urgente ? ' <span style="color:#B91C1C;font-size:12px;font-weight:700;">Urgente</span>' : ''}<br>${e(texto)}
    </td></tr>`;
  const boton = enlace && `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0;"><tr><td bgcolor="${marca.colorBotones}" style="border-radius:9px;">
      <a href="${e(enlace)}" style="${letra}display:inline-block;padding:13px 28px;font-size:15px;font-weight:700;color:${tintaSobre(marca.colorBotones)};text-decoration:none;">Abrir hojas de vida</a>
    </td></tr></table>`;
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#F3F4F6;">
<${tabla} bgcolor="#F3F4F6"><tr><td align="center" style="padding:28px 12px;">
  <${tabla} bgcolor="#FFFFFF" style="max-width:560px;border:1px solid #E5E7EB;border-radius:14px;overflow:hidden;">
    <tr><td style="padding:22px 32px;">${encabezadoDeCorreo(marca, letra)}</td></tr>
    <tr><td bgcolor="${marca.colorPrincipal}" style="${letra}padding:26px 32px;color:${tintaSobre(marca.colorPrincipal)};">
      <div style="font-size:23px;line-height:30px;font-weight:700;">Resumen de Talento Humano</div>
      <div style="padding-top:4px;font-size:15px;line-height:22px;">${e(resumen)}</div>
    </td></tr>
    <tr><td style="padding:14px 32px 18px;">
      <${tabla}>${visibles.map(fila).join('')}</table>
      ${demas && `<p style="${letra}margin:14px 0 0;font-size:14px;color:#374151;">${e(demas)}</p>`}
      ${boton}
    </td></tr>
    <tr><td bgcolor="#F9FAFB" style="${letra}padding:18px 32px;border-top:1px solid #E5E7EB;font-size:12px;line-height:19px;color:#6B7280;">${e(pie)}</td></tr>
  </table>
</td></tr></table>
</body></html>`;
}
