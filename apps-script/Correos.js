/**
 * Correo que avisa a un administrador o líder que ya puede entrar. Sale del Gmail dueño de la
 * hoja con MailApp, sin costo: 100 destinatarios al día en una cuenta de Gmail.
 */
const TEXTOS_INVITACION = {
  admin: {
    rol: 'Administrador',
    ruta: '#/admin',
    resumen: 'Ya puedes entrar al panel de administración.',
    detalle: 'Desde el panel puedes crear eventos, ver los asistentes y administrar a los líderes con sus listados.',
    aviso: 'En el panel hay datos personales de otras personas. No compartas tu cuenta.',
  },
  limitado: {
    rol: 'Usuario del panel',
    ruta: '#/admin',
    resumen: 'Ya puedes entrar al panel.',
    detalle: 'En el menú verás los módulos que te asignó el administrador.',
    aviso: 'En el panel puede haber datos personales de otras personas. No compartas tu cuenta.',
  },
  lider: {
    rol: 'Líder',
    ruta: '#/lider',
    resumen: 'Ya puedes crear tus listas de personas.',
    detalle: 'La primera vez completas tus datos. Después creas una lista por cada barrio, vereda o grupo y agregas a las personas.',
    aviso: 'Agrega solo a personas que hayan autorizado el uso de sus datos.',
  },
};

/** `sitio` es la dirección de la web, sin la ruta. */
function enviarInvitacion(persona, tipo, sitio) {
  if (!/^(https:\/\/|http:\/\/localhost[:/])[^\s"'<>#]+$/.test(sitio)) throw errorApi('datos_invalidos', 'La dirección de la web no es válida.');
  if (String(persona.activo).toLowerCase() !== 'si') throw errorApi('datos_invalidos', 'Activa su acceso antes de enviarle el correo.');
  if (MailApp.getRemainingDailyQuota() < 1) {
    throw errorApi('sin_cupo', 'Ya se enviaron los correos que Google permite por día. Intenta mañana o cópiale el enlace de ingreso.');
  }
  try {
    MailApp.sendEmail(crearInvitacion(persona, tipo, sitio, configuracionVigente()));
  } catch (error) {
    console.error(error.stack || error);
    throw errorApi('correo_fallido', 'La cuenta quedó creada, pero no pudimos enviar el correo. Revisa la dirección o cópiale el enlace de ingreso.');
  }
  return { correo: persona.correo };
}

function invitarAdministrador(datos) {
  const filas = leerFilas('Administradores');
  const usuario = filas[posicionDeAdministrador(filas, datos.correo)];
  return enviarInvitacion(usuario, tieneAccesoTotal(usuario) ? 'admin' : 'limitado', datos.sitio);
}

function invitarLider(datos) {
  const lider = leerFilas('Lideres').find((fila) => fila.id === datos.id);
  if (!lider) throw errorApi('no_existe', 'Ese registro ya no existe. Recarga la página.');
  return enviarInvitacion(lider, 'lider', datos.sitio);
}

function crearInvitacion(persona, tipo, sitio, marca) {
  const textos = TEXTOS_INVITACION[tipo];
  const enlace = sitio + textos.ruta;
  const nombre = String(persona.nombre || '').trim();
  const pasos = ['Abre el enlace desde tu celular o computador.', 'Pulsa «Continuar con Google».', 'Elige la cuenta ' + persona.correo + '.'];
  const mensaje = {
    to: persona.correo,
    name: marca.nombre,
    subject: 'Tu acceso a ' + marca.nombre + ' está listo',
    body: [
      'Hola' + (nombre ? ', ' + nombre : '') + '.',
      textos.resumen + ' ' + textos.detalle,
      'Rol: ' + textos.rol + '\nCuenta de Google: ' + persona.correo + '\nEnlace de ingreso: ' + enlace,
      pasos.map((paso, i) => i + 1 + '. ' + paso).join('\n'),
      textos.aviso,
      [marca.nombre, marca.lema].filter(Boolean).join('\n'),
    ].join('\n\n'),
    htmlBody: htmlInvitacion({ textos, enlace, nombre, correo: persona.correo, pasos, marca }),
  };
  if (marca.logo) mensaje.inlineImages = { logo: imagenDelLogo(marca.logo) };
  if (marca.correoDatos) mensaje.replyTo = marca.correoDatos;
  return mensaje;
}

function imagenDelLogo(logo) {
  const [, tipo, contenido] = /^data:(image\/[a-z]+);base64,(.+)$/.exec(logo);
  return Utilities.newBlob(Utilities.base64Decode(contenido), tipo, 'logo.' + tipo.split('/')[1]);
}

/**
 * Muchos buzones bloquean las imágenes de un remitente nuevo. Por eso el logo inicial se dibuja
 * con tablas, y con un logo propio el nombre va siempre escrito debajo.
 */
function encabezadoDeCorreo(marca, letra) {
  const e = escaparHtml;
  const tinta = tintaSobre(marca.colorPrincipal);
  const tabla = 'table role="presentation" cellpadding="0" cellspacing="0"';
  const lema = marca.lema ? `<div style="padding-top:2px;font-size:13px;line-height:18px;color:#6B7280;">${e(marca.lema)}</div>` : '';
  const nombre = `<div style="${letra}font-size:17px;line-height:22px;font-weight:700;color:#111827;">${e(marca.nombre)}</div>`;
  const texto = `${nombre}<div style="${letra}">${lema}</div>`;
  if (marca.logo) return `<img src="cid:logo" alt="" style="display:block;max-width:180px;max-height:64px;margin-bottom:12px;border:0;">${texto}`;
  return `<${tabla}><tr>
      <td width="46" valign="middle"><${tabla} width="46" style="width:46px;"><tr><td width="46" height="46" align="center" bgcolor="${marca.colorPrincipal}" style="border-radius:12px;">
        <${tabla}><tr><td width="28" height="28" align="center" style="border:3px dashed ${tinta};border-radius:17px;">
          <${tabla}><tr><td width="20" height="20" align="center" bgcolor="${tinta}" style="border-radius:10px;font-family:Arial,sans-serif;font-size:13px;line-height:20px;font-weight:700;color:${marca.colorPrincipal};">&#10003;</td></tr></table>
        </td></tr></table>
      </td></tr></table></td>
      <td valign="middle" style="padding-left:12px;">${texto}</td>
    </tr></table>`;
}

/** Tablas y estilos en línea: es lo que entienden Gmail, Outlook y los demás. */
function htmlInvitacion({ textos, enlace, nombre, correo, pasos, marca }) {
  const e = escaparHtml;
  const principal = marca.colorPrincipal;
  const tinta = tintaSobre(principal);
  const letra = "font-family:Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
  const dato = (titulo, valor, ultimo) => `<tr>
      <td style="${letra}padding:12px 16px;font-size:13px;color:#6B7280;${ultimo ? '' : 'border-bottom:1px solid #E5E7EB;'}">${titulo}</td>
      <td align="right" style="${letra}padding:12px 16px;font-size:14px;font-weight:600;color:#111827;word-break:break-word;${ultimo ? '' : 'border-bottom:1px solid #E5E7EB;'}">${valor}</td>
    </tr>`;
  const paso = (texto, i) => `<tr>
      <td width="26" valign="top" style="padding:5px 0;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="24" height="24" align="center" bgcolor="#F3F4F6" style="${letra}border-radius:12px;font-size:12px;font-weight:700;color:#374151;">${i + 1}</td></tr></table></td>
      <td style="${letra}padding:5px 0 5px 12px;font-size:14px;line-height:24px;color:#374151;">${e(texto)}</td>
    </tr>`;
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#F3F4F6;">
<div style="display:none;max-height:0;overflow:hidden;">${e(textos.resumen)} Entra con tu cuenta de Google.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#F3F4F6"><tr><td align="center" style="padding:28px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#FFFFFF" style="max-width:560px;border:1px solid #E5E7EB;border-radius:14px;overflow:hidden;">
    <tr><td style="padding:22px 32px;">${encabezadoDeCorreo(marca, letra)}</td></tr>
    <tr><td bgcolor="${principal}" style="${letra}padding:32px;color:${tinta};">
      <div style="font-size:25px;line-height:32px;font-weight:700;">Tu acceso está listo</div>
      <div style="padding-top:6px;font-size:15px;line-height:22px;">${e(textos.resumen)}</div>
    </td></tr>
    <tr><td style="padding:28px 32px 8px;">
      <p style="${letra}margin:0 0 10px;font-size:16px;font-weight:600;color:#111827;">Hola${nombre ? ', ' + e(nombre) : ''}.</p>
      <p style="${letra}margin:0 0 22px;font-size:15px;line-height:24px;color:#374151;">${e(textos.detalle)}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E5E7EB;border-radius:10px;">
        ${dato('Rol', textos.rol)}${dato('Cuenta', e(correo), true)}
      </table>
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td bgcolor="${marca.colorBotones}" style="border-radius:9px;">
        <a href="${e(enlace)}" style="${letra}display:inline-block;padding:13px 28px;font-size:15px;font-weight:700;color:${tintaSobre(marca.colorBotones)};text-decoration:none;">Entrar ahora</a>
      </td></tr></table>
      <p style="${letra}margin:0 0 6px;font-size:14px;font-weight:600;color:#111827;">Cómo entrar</p>
      <table role="presentation" cellpadding="0" cellspacing="0">${pasos.map(paso).join('')}</table>
      <p style="${letra}margin:18px 0 22px;font-size:13px;line-height:20px;color:#6B7280;">${e(textos.aviso)}</p>
    </td></tr>
    <tr><td bgcolor="#F9FAFB" style="${letra}padding:18px 32px;border-top:1px solid #E5E7EB;font-size:12px;line-height:19px;color:#6B7280;">
      Si el botón no abre, copia este enlace: <a href="${e(enlace)}" style="color:#374151;word-break:break-all;">${e(enlace)}</a><br>
      Recibes este correo porque un administrador de ${e(marca.nombre)} creó tu acceso. Si no lo esperabas, ignóralo.
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

function escaparHtml(texto) {
  return String(texto).replace(/[&<>"']/g, (signo) => '&#' + signo.charCodeAt(0) + ';');
}

/** Blanco u oscuro, el que mejor se lee sobre el fondo. Es la misma regla de src/marca.ts. */
function tintaSobre(fondo) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(fondo.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  const luz = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const luzOscuro = 0.0099;
  return 1.05 / (luz + 0.05) >= (luz + 0.05) / (luzOscuro + 0.05) ? '#FFFFFF' : '#111827';
}
