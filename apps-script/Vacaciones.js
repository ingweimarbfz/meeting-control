/**
 * Vacaciones de quienes tienen vinculación directa: 15 días hábiles por año (artículo 186 del Código
 * Sustantivo del Trabajo). La prestación de servicios y las demás modalidades no las generan.
 */
const DIAS_POR_ANIO = 15;
const TIPOS_DE_VACACIONES = ['Disfrute', 'Compensadas en dinero'];
const GRUPO_LABORAL = 'Vinculación directa';
// [mes, día, desde qué año rige]
const FESTIVOS_FIJOS = [[1, 1], [5, 1], [7, 20], [8, 7], [12, 8], [12, 25]];
// Pasan al lunes siguiente. El 9 de julio lo creó la Ley 2578 de 2026.
const FESTIVOS_DE_LUNES = [[1, 6], [3, 19], [6, 29], [7, 9, 2026], [8, 15], [10, 12], [11, 1], [11, 11]];

const diaDeLaSemana = (fecha) => new Date(fecha + 'T00:00:00Z').getUTCDay();
const fechaDe = (anio, mes, dia) => new Date(Date.UTC(anio, mes - 1, dia)).toISOString().slice(0, 10);

/** Domingo de Pascua, por el algoritmo de Meeus. */
function pascua(anio) {
  const a = anio % 19;
  const siglo = Math.floor(anio / 100);
  const c = anio % 100;
  const g = Math.floor((siglo - Math.floor((siglo + 8) / 25) + 1) / 3);
  const h = (19 * a + siglo - Math.floor(siglo / 4) - g + 15) % 30;
  const l = (32 + 2 * (siglo % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const suma = h + l - 7 * m + 114;
  return fechaDe(anio, Math.floor(suma / 31), (suma % 31) + 1);
}

const festivosPorAnio = {};

function festivosDe(anio) {
  if (!festivosPorAnio[anio]) {
    const rigen = (lista) => lista.filter(([, , desde]) => !desde || anio >= desde).map(([mes, dia]) => fechaDe(anio, mes, dia));
    const domingo = pascua(anio);
    festivosPorAnio[anio] = rigen(FESTIVOS_FIJOS)
      .concat(rigen(FESTIVOS_DE_LUNES).map((fecha) => sumarDias(fecha, (8 - diaDeLaSemana(fecha)) % 7)))
      // Jueves y Viernes Santo, Ascensión, Corpus Christi y Sagrado Corazón.
      .concat([-3, -2, 43, 64, 71].map((dias) => sumarDias(domingo, dias)));
  }
  return festivosPorAnio[anio];
}

/** El sábado es hábil solo para quien lo trabaja. */
function esHabil(fecha, sabados) {
  const dia = diaDeLaSemana(fecha);
  return dia !== 0 && (dia !== 6 || sabados) && !festivosDe(Number(fecha.slice(0, 4))).includes(fecha);
}

/** Último día de descanso y día de regreso, contando los días hábiles desde `inicia` inclusive. */
function calcularVacaciones(inicia, dias, sabados) {
  let termina = inicia;
  for (let faltan = dias; ; termina = sumarDias(termina, 1)) {
    if (esHabil(termina, sabados)) faltan--;
    if (!faltan) break;
  }
  let regresa = sumarDias(termina, 1);
  while (!esHabil(regresa, sabados)) regresa = sumarDias(regresa, 1);
  return { termina, regresa };
}

/** Días entre dos fechas, ambas incluidas, con meses de 30 días, como se liquidan las prestaciones. */
function dias360(desde, hasta) {
  const [a1, m1, d1] = desde.split('-').map(Number);
  const [a2, m2, d2] = hasta.split('-').map(Number);
  const finDeMes = sumarDias(hasta, 1).slice(8) === '01';
  return Math.max(0, (a2 - a1) * 360 + (m2 - m1) * 30 + (finDeMes ? 30 : d2) - Math.min(d1, 30) + 1);
}

const esLaboral = ({ tipo }) => TIPOS_DE_CONTRATO.some(([grupo, nombre]) => grupo === GRUPO_LABORAL && nombre === tipo);

/** Desde cuándo trabaja sin interrupción con contrato laboral. Vacío si hoy no tiene uno. */
function inicioDelVinculo(contratos) {
  const hoy = hoyEnColombia();
  const laborales = contratos.filter((fila) => esLaboral(fila) && fila.inicia <= hoy).sort((a, b) => b.inicia.localeCompare(a.inicia));
  const enCurso = laborales.filter((fila) => !fila.termina || fila.termina >= hoy);
  if (!enCurso.length) return '';
  return laborales.reduce((desde, { inicia, termina }) =>
    // Se une con el anterior si no hubo más de un día por fuera.
    (inicia < desde && (!termina || sumarDias(termina, 2) >= desde) ? inicia : desde), enCurso[enCurso.length - 1].inicia);
}

const aDosDecimales = (numero) => Math.round(numero * 100) / 100;

/** Lo causado, lo tomado y el saldo de una persona. Las vacaciones de un vínculo anterior no descuentan. */
function vacacionesDe(contratos, registros) {
  const historial = registros.map(vacacionesParaPanel).sort((a, b) => b.inicia.localeCompare(a.inicia));
  const hoy = hoyEnColombia();
  const desde = inicioDelVinculo(contratos);
  if (!desde) return { aplica: false, desde: '', causados: 0, tomados: 0, saldo: 0, proximas: '', historial };
  const causados = aDosDecimales(dias360(desde, hoy) * DIAS_POR_ANIO / 360);
  const delVinculo = historial.filter(({ inicia }) => inicia >= desde);
  const tomados = delVinculo.reduce((suma, { dias }) => suma + dias, 0);
  const futuras = delVinculo.filter(({ tipo, inicia }) => tipo === TIPOS_DE_VACACIONES[0] && inicia > hoy);
  return {
    aplica: true, desde, causados, tomados, saldo: aDosDecimales(causados - tomados),
    proximas: futuras.length ? futuras[futuras.length - 1].inicia : '', historial,
  };
}

function vacacionesParaPanel(fila) {
  return {
    id: fila.id,
    tipo: fila.tipo,
    inicia: fila.inicia,
    termina: fila.termina,
    regresa: fila.regresa,
    dias: Number(fila.dias),
    notas: fila.notas,
    creadoPor: fila.creado_por,
  };
}

function validarVacaciones(datos) {
  const inicia = validarFecha(datos.inicia, 'Escribe una fecha válida.');
  if (!inicia) throw errorApi('datos_invalidos', 'Escribe la fecha.');
  if (!TIPOS_DE_VACACIONES.includes(datos.tipo)) throw errorApi('datos_invalidos', 'Elige si las disfruta o se pagan en dinero.');
  const enDinero = datos.tipo === TIPOS_DE_VACACIONES[1];
  const dias = Number(datos.dias);
  // La mitad de un año son 7,5 días, así que en dinero se aceptan medios días.
  if (!(dias > 0 && dias <= 90) || !Number.isInteger(enDinero ? dias * 2 : dias)) {
    throw errorApi('datos_invalidos', 'Los días hábiles van de 1 a 90' + (enDinero ? ', y se aceptan medios.' : ', sin decimales.'));
  }
  const fechas = enDinero ? { termina: '', regresa: '' } : calcularVacaciones(inicia, dias, datos.sabados === true);
  return Object.assign({ tipo: datos.tipo, inicia, dias }, fechas);
}

function guardarVacaciones(datos, usuario) {
  const campos = Object.assign(validarVacaciones(datos), { notas: textoCorto(datos.notas, 500) });
  return conBloqueo(() => {
    const persona = buscarTrabajador(leerFilas('Personal'), datos.personaId, usuario);
    const dePersona = (nombreHoja) => leerFilas(nombreHoja).filter((fila) => fila.persona_id === persona.id);
    const { aplica, desde, causados, historial } = vacacionesDe(dePersona('Contratos'), dePersona('Vacaciones'));
    if (!aplica) throw errorApi('datos_invalidos', 'Solo tiene vacaciones quien está con un contrato laboral en curso.');
    if (campos.inicia < desde) throw errorApi('datos_invalidos', 'La fecha no puede ser anterior a su ingreso, el ' + fechaEscrita(desde) + '.');
    const [disfrute, enDinero] = TIPOS_DE_VACACIONES;
    if (campos.tipo === disfrute) {
      const cruce = historial.find((otra) => otra.tipo === disfrute && otra.inicia <= campos.termina && otra.termina >= campos.inicia);
      if (cruce) throw errorApi('datos_invalidos', 'Se cruza con las vacaciones que empiezan el ' + fechaEscrita(cruce.inicia) + '.');
    } else {
      const pagados = historial.filter((otra) => otra.tipo === enDinero && otra.inicia >= desde).reduce((suma, { dias }) => suma + dias, campos.dias);
      // Artículo 189 del Código Sustantivo del Trabajo.
      if (pagados > causados / 2) throw errorApi('datos_invalidos', 'En dinero se paga hasta la mitad de lo causado: ' + String(Math.floor(causados) / 2).replace('.', ',') + ' días en total.');
    }
    agregarFila('Vacaciones', Object.assign({ id: Utilities.getUuid(), persona_id: persona.id, creado_por: usuario.correo, creado_en: new Date().toISOString() }, campos));
    return trabajadorCompleto(persona, leerVinculacion());
  });
}
