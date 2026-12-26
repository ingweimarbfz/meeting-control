import { createHmac, randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { crearServidor, crearToken, DUENO } from './google-simulado';

let servidor: ReturnType<typeof crearServidor>;
beforeEach(() => { servidor = crearServidor(); });

const codigoDe = (respuesta: { error?: { codigo: string } }) => respuesta.error?.codigo;
const valida = {
  nombre: 'Encuentros',
  correoDatos: 'datos@ejemplo.com',
  logo: '',
  colorPrincipal: '#1D4E9E',
  colorBotones: '#14202B',
  textoAutorizacion: 'Autorizo el registro.',
  textoListados: 'Autorizo el listado.',
  modoRegistro: 'abierto',
  maximoPorCelular: 0,
};

describe('instalar', () => {
  it('crea las pestañas y deja a quien instala como administrador', () => {
    expect([...servidor.hojas.keys()]).toEqual(['Eventos', 'Asistentes', 'Lideres', 'Personas', 'Configuracion', 'Administradores', 'Cuentas']);
    expect(servidor.hojas.get('Administradores')!.filas[1]).toEqual([DUENO, '', 'si', '', '', '']);
  });
  it('agrega las columnas nuevas y cambia el color inicial anterior sin perder datos', () => {
    const evento = crearEvento();
    const eventos = servidor.hojas.get('Eventos')!;
    eventos.filas = eventos.filas.map((fila) => fila.slice(0, 14));
    servidor.pedir('configuracion.guardar', { ...valida, colorPrincipal: '#0B6068' }, crearToken());
    servidor.instalar();
    expect(eventos.filas[0].slice(14)).toEqual(['responsable', 'modo_registro']);
    const [guardado] = servidor.pedir('eventos.listar', {}, crearToken()).datos;
    expect(guardado).toMatchObject({ nombre: evento.nombre, responsable: '', modoRegistro: '' });
    expect(servidor.pedir('configuracion.ver').datos).toMatchObject({ colorPrincipal: '#4F46E5', colorBotones: valida.colorBotones });
  });
  it('se detiene si alguien movió las columnas', () => {
    crearEvento();
    servidor.hojas.get('Eventos')!.filas[0].reverse();
    expect(() => servidor.instalar()).toThrow('Eventos');
  });
  it('se puede repetir sin duplicar ni borrar nada', () => {
    servidor.instalar();
    expect(servidor.hojas.get('Administradores')!.filas).toHaveLength(2);
  });
});

describe('acceso al panel', () => {
  it('deja entrar a un administrador activo', () => {
    expect(servidor.pedir('sesion.ver', {}, crearToken())).toEqual({
      ok: true, datos: { correo: DUENO, nombre: 'Dueña Ñandú' },
    });
  });
  it.each([
    ['sin token', undefined],
    ['texto cualquiera', 'a.b.c'],
    ['firmado por otra llave', crearToken({}, { ajena: true })],
    ['sin firma real', crearToken({}, { alg: 'none' })],
    ['de otra aplicación', crearToken({ aud: 'otra' })],
    ['de otro emisor', crearToken({ iss: 'https://ejemplo.com' })],
    ['vencido', crearToken({ exp: Math.floor(Date.now() / 1000) - 1 })],
    ['sin vencimiento', crearToken({ exp: undefined })],
    ['con contenido alterado', (() => {
      const [a, , c] = crearToken({ email: 'otra@gmail.com' }).split('.');
      return `${a}.${crearToken().split('.')[1]}.${c}`;
    })()],
  ])('rechaza un token %s', (_caso, token) => {
    expect(codigoDe(servidor.pedir('sesion.ver', {}, token))).toBe('sesion_invalida');
  });
  it('rechaza cuentas que no están en la lista o están inactivas', () => {
    expect(codigoDe(servidor.pedir('sesion.ver', {}, crearToken({ email: 'otra@gmail.com' })))).toBe('sin_permiso');
    servidor.hojas.get('Administradores')!.filas[1][2] = 'no';
    expect(codigoDe(servidor.pedir('sesion.ver', {}, crearToken()))).toBe('sin_permiso');
  });
  it('rechaza correos cuyo dueño Google no garantiza', () => {
    servidor.hojas.get('Administradores')!.filas.push(['a@empresa.com', '', 'si']);
    const datos = { email: 'a@empresa.com' };
    expect(codigoDe(servidor.pedir('sesion.ver', {}, crearToken(datos)))).toBe('sin_permiso');
    expect(servidor.pedir('sesion.ver', {}, crearToken({ ...datos, hd: 'empresa.com' })).ok).toBe(true);
  });
  it('no gasta consultas a Google con tokens de llaves desconocidas', () => {
    for (let i = 0; i < 5; i++) servidor.pedir('sesion.ver', {}, crearToken({}, { kid: `x${i}` }));
    expect(servidor.estado.consultasDeLlaves).toBe(1);
  });
});

describe('configuración', () => {
  it('es visible sin iniciar sesión, pero solo un administrador la cambia', () => {
    expect(servidor.pedir('configuracion.ver').datos.nombre).toBe('Tu organización');
    expect(codigoDe(servidor.pedir('configuracion.guardar', valida))).toBe('sesion_invalida');
    expect(servidor.pedir('configuracion.ver').datos.nombre).toBe('Tu organización');
  });
  it('guarda los cambios y numera la versión del texto de autorización', () => {
    servidor.pedir('configuracion.ver');
    servidor.pedir('configuracion.guardar', valida, crearToken());
    expect(servidor.pedir('configuracion.ver').datos).toEqual({ ...valida, autorizacionVersion: 2 });
    servidor.pedir('configuracion.guardar', { ...valida, nombre: 'Otro' }, crearToken());
    expect(servidor.pedir('configuracion.ver').datos.autorizacionVersion).toBe(2);
  });
  it('no deja que un texto se convierta en fórmula de la hoja', () => {
    servidor.pedir('configuracion.guardar', { ...valida, nombre: '=IMPORTXML("x")' }, crearToken());
    const fila = servidor.hojas.get('Configuracion')!.filas.find((f) => f[0] === 'nombre')!;
    expect(fila[1]).toBe(' =IMPORTXML("x")');
    expect(servidor.pedir('configuracion.ver').datos.nombre).toBe('=IMPORTXML("x")');
  });
  it.each([
    ['nombre vacío', { nombre: ' ' }],
    ['correo inválido', { correoDatos: 'x' }],
    ['máximo inválido', { maximoPorCelular: -1 }],
    ['mesa sin correo', { modoRegistro: 'mesa' }],
    ['correo de mesa inválido', { correosMesa: 'mesa@gmail.com, otro' }],
    ['color inválido', { colorPrincipal: 'red' }],
    ['logo que no es imagen', { logo: 'data:text/html;base64,AAAA' }],
    ['logo muy pesado', { logo: `data:image/png;base64,${'A'.repeat(45000)}` }],
  ])('rechaza %s', (_caso, cambio) => {
    expect(codigoDe(servidor.pedir('configuracion.guardar', { ...valida, ...cambio }, crearToken()))).toBe('datos_invalidos');
  });
});

const HORA = 3600000;
const PUNTO = { latitud: 4.6, longitud: -74.1 };
const nuevoEvento = (cambios = {}) => ({
  nombre: 'Encuentro', tipo: 'Reunión general', lugar: 'Salón', direccion: 'Calle 5',
  inicia: new Date(Date.now() - HORA).toISOString(), termina: new Date(Date.now() + HORA).toISOString(),
  ...PUNTO, radioM: 200, codigoDictado: '', responsable: 'Marta Ríos', ...cambios,
});
const crearEvento = (cambios = {}) => servidor.pedir('eventos.guardar', nuevoEvento(cambios), crearToken()).datos;
const persona = (codigo: string, cambios = {}) => ({
  id: randomUUID(), codigo, nombre: 'Laura  Quintero', documento: '1.020.300', celular: '', correo: '', sexo: 'Mujer',
  direccion: '', ...PUNTO, precision: 10, capturadoEn: new Date().toISOString(), equipoId: 'equipo-1',
  mayorDeEdad: true, autoriza: true, autorizacionVersion: 1, ...cambios,
});
const registrar = (codigo: string, cambios = {}) => servidor.pedir('asistencia.registrar', persona(codigo, cambios));
const listar = (eventoId: string) => servidor.pedir('asistentes.listar', { eventoId }, crearToken()).datos;

describe('permisos', () => {
  it.each(['configuracion.completa', 'panel.ver', 'eventos.listar', 'eventos.guardar', 'eventos.cerrar', 'asistentes.listar', 'asistentes.agregar', 'asistentes.eliminar',
    'administradores.listar', 'administradores.guardar', 'administradores.eliminar', 'lideres.listar', 'lideres.guardar', 'lideres.eliminar', 'lideres.panel', 'personas.listar', 'personas.guardar', 'personas.eliminar'])(
    '%s exige un administrador', (accion) => {
      expect(codigoDe(servidor.pedir(accion, {}))).toBe('sesion_invalida');
      expect(codigoDe(servidor.pedir(accion, {}, crearToken({ email: 'otra@gmail.com' })))).toBe('sin_permiso');
    });
});

describe('eventos', () => {
  it('se crea con un código y el público no ve el punto GPS, el código dictado ni quién lo creó', () => {
    const evento = crearEvento({ codigoDictado: '0412' });
    expect(evento.codigo).toMatch(/^[A-Z2-9]{6}$/);
    expect(evento.codigoDictado).toBe('0412');
    const { datos } = servidor.pedir('evento.ver', { codigo: ` ${evento.codigo.toLowerCase()} ` });
    expect(datos).toEqual({
      codigo: evento.codigo, nombre: 'Encuentro', lugar: 'Salón', direccion: 'Calle 5',
      inicia: evento.inicia, termina: evento.termina, estado: 'abierto', pideCodigo: true, modo: 'abierto', maximoPorCelular: 0,
    });
  });
  it.each(['', 'NOEXISTE', undefined])('avisa cuando el código es %s', (codigo) => {
    expect(codigoDe(servidor.pedir('evento.ver', { codigo }))).toBe('evento_no_existe');
  });
  it('se edita sin cambiar el QR y el cambio se ve de inmediato', () => {
    const evento = crearEvento();
    servidor.pedir('evento.ver', { codigo: evento.codigo });
    const editado = servidor.pedir('eventos.guardar', { ...evento, nombre: 'Otro nombre' }, crearToken()).datos;
    expect(editado.codigo).toBe(evento.codigo);
    expect(servidor.pedir('evento.ver', { codigo: evento.codigo }).datos.nombre).toBe('Otro nombre');
    expect(servidor.pedir('eventos.listar', {}, crearToken()).datos).toHaveLength(1);
  });
  it.each([
    ['sin nombre', { nombre: '' }],
    ['sin responsable', { responsable: ' ' }],
    ['de mesa sin correo autorizado', { modoRegistro: 'mesa' }],
    ['con cierre antes del inicio', { termina: new Date(Date.now() - 2 * HORA).toISOString() }],
    ['sin punto', { latitud: null }],
    ['con radio enorme', { radioM: 50000 }],
    ['con código dictado inválido', { codigoDictado: '12' }],
  ])('rechaza un evento %s', (_caso, cambio) => {
    expect(codigoDe(servidor.pedir('eventos.guardar', nuevoEvento(cambio), crearToken()))).toBe('datos_invalidos');
  });
});

describe('registro de asistencia', () => {
  it('guarda a la persona y devuelve su número', () => {
    const evento = crearEvento();
    expect(registrar(evento.codigo).datos.numero).toBe(1);
    expect(listar(evento.id)[0]).toMatchObject({
      nombre: 'Laura Quintero', documento: '1020300', ubicacion: 'en_sitio', distanciaM: 0, sinConexion: false,
    });
  });
  it('permite registrar a varias personas desde el mismo celular', () => {
    const evento = crearEvento();
    for (const documento of ['1111', '2222', '3333']) expect(registrar(evento.codigo, { documento }).ok).toBe(true);
    expect(new Set(listar(evento.id).map((a: { equipoId: string }) => a.equipoId))).toEqual(new Set(['equipo-1']));
  });
  it('no repite a una persona en el evento, aunque escriba distinto el documento', () => {
    const evento = crearEvento();
    registrar(evento.codigo);
    expect(codigoDe(registrar(evento.codigo, { documento: '1020300' }))).toBe('ya_registrado');
    expect(registrar(crearEvento().codigo).ok).toBe(true);
  });
  it('un reintento del mismo envío no se duplica', () => {
    const evento = crearEvento();
    const envio = persona(evento.codigo);
    const primera = servidor.pedir('asistencia.registrar', envio);
    expect(servidor.pedir('asistencia.registrar', envio)).toEqual(primera);
    expect(listar(evento.id)).toHaveLength(1);
  });
  it('las filas vacías en medio de la hoja no cuentan ni desplazan los registros', () => {
    const evento = crearEvento();
    registrar(evento.codigo, { documento: '1111' });
    const hoja = servidor.hojas.get('Asistentes')!;
    hoja.filas.push(Array(21).fill(''), Array(21).fill(''));
    expect(registrar(evento.codigo, { documento: '2222' }).datos.numero).toBe(2);
    const lista = listar(evento.id);
    expect(lista.map((a: { documento: string }) => a.documento)).toEqual(['1111', '2222']);
    servidor.pedir('asistentes.eliminar', { id: lista[1].id }, crearToken());
    expect(hoja.filas.map((fila) => fila[3])).toEqual(['documento', '1111', '', '']);
  });
  it('guarda en un solo lote lo que otras solicitudes dejaron en la cola', () => {
    const evento = crearEvento();
    // Aparta en la cola lo que cada solicitud envía, como si todas llegaran antes de que alguna escribiera.
    const encolar = (cambios: object) => {
      const guardar = servidor.cache.set.bind(servidor.cache);
      let puesto: [string, string] | undefined;
      servidor.cache.set = (clave, valor) => { if (clave.startsWith('cola_')) puesto = [clave, valor]; return guardar(clave, valor); };
      const respuesta = registrar(evento.codigo, cambios);
      servidor.cache.set = guardar;
      return { puesto: puesto!, respuesta };
    };
    const cola = [{ documento: '1111' }, { documento: '1111', nombre: 'Repetida' }, { documento: '2222' }].map((cambios) => encolar(cambios).puesto[1]);
    const hoja = servidor.hojas.get('Asistentes')!;
    hoja.filas.splice(1);
    servidor.cache.clear();
    cola.forEach((valor, i) => servidor.cache.set(`cola_${i}`, valor));

    expect(registrar(evento.codigo, { documento: '3333' }).datos.numero).toBe(1);
    expect(listar(evento.id).map((a: { documento: string }) => a.documento)).toEqual(['3333', '1111', '2222']);
    const respuestas = cola.map((valor) => JSON.parse(servidor.cache.get(`respuesta_${JSON.parse(valor).turno}`)!));
    expect(respuestas.map((r) => r.recibo?.numero ?? r.error.codigo)).toEqual([2, 'ya_registrado', 3]);
    expect([...servidor.cache.keys()].filter((clave) => clave.startsWith('cola_'))).toEqual([]);
  });
  it('guarda el registro aunque la cola lo pierda', () => {
    const evento = crearEvento();
    const guardar = servidor.cache.set.bind(servidor.cache);
    servidor.cache.set = (clave, valor) => (clave.startsWith('cola_') ? servidor.cache : guardar(clave, valor));
    expect(registrar(evento.codigo).datos.numero).toBe(1);
    expect(listar(evento.id)).toHaveLength(1);
  });
  it.each([
    ['fuera del radio', { latitud: 4.61 }, 'fuera_del_lugar'],
    ['con GPS muy impreciso y lejos', { latitud: 4.61, precision: 900 }, 'gps_impreciso'],
    ['sin ubicación', { latitud: undefined }, 'sin_ubicacion'],
    ['con precisión falsa', { latitud: 4.61, precision: -5 }, 'sin_ubicacion'],
    ['sin autorizar', { autoriza: false }, 'datos_invalidos'],
    ['menor de edad', { mayorDeEdad: false }, 'datos_invalidos'],
    ['sin documento', { documento: '' }, 'datos_invalidos'],
    ['sin sexo', { sexo: '' }, 'datos_invalidos'],
    ['con correo inválido', { correo: 'x' }, 'datos_invalidos'],
  ])('rechaza a alguien %s', (_caso, cambio, codigo) => {
    const evento = crearEvento();
    expect(codigoDe(registrar(evento.codigo, cambio))).toBe(codigo);
    expect(listar(evento.id)).toHaveLength(0);
  });
  it('tolera el error normal del GPS cerca del borde', () => {
    expect(registrar(crearEvento().codigo, { latitud: 4.6025, precision: 90 }).ok).toBe(true);
  });
  it('solo funciona durante la reunión', () => {
    const antes = crearEvento({ inicia: new Date(Date.now() + HORA / 2).toISOString() });
    expect(codigoDe(registrar(antes.codigo))).toBe('evento_programado');
    const evento = crearEvento();
    servidor.pedir('evento.ver', { codigo: evento.codigo });
    servidor.pedir('eventos.cerrar', { id: evento.id }, crearToken());
    vi.useFakeTimers({ now: Date.now() + 1000 });
    expect(codigoDe(registrar(evento.codigo))).toBe('evento_cerrado');
    vi.useRealTimers();
  });
  it('recibe después lo que se guardó sin internet durante la reunión', () => {
    const evento = crearEvento({ inicia: new Date(Date.now() - 5 * HORA).toISOString(), termina: new Date(Date.now() - 3 * HORA).toISOString() });
    expect(registrar(evento.codigo, { capturadoEn: new Date(Date.now() - 4 * HORA).toISOString() }).ok).toBe(true);
    expect(listar(evento.id)[0].sinConexion).toBe(true);
    expect(codigoDe(registrar(evento.codigo, { documento: '9999', capturadoEn: new Date(Date.now() - HORA).toISOString() }))).toBe('evento_cerrado');
    const viejo = crearEvento({ inicia: new Date(Date.now() - 60 * HORA).toISOString(), termina: new Date(Date.now() - 50 * HORA).toISOString() });
    expect(codigoDe(registrar(viejo.codigo, { capturadoEn: new Date(Date.now() - 55 * HORA).toISOString() }))).toBe('evento_cerrado');
  });
  it('exige el código dictado cuando el evento lo tiene', () => {
    const evento = crearEvento({ codigoDictado: '0412' });
    expect(codigoDe(registrar(evento.codigo, { codigoDictado: '412' }))).toBe('codigo_incorrecto');
    expect(registrar(evento.codigo, { codigoDictado: '0412' }).ok).toBe(true);
  });
});

describe('reglas de registro', () => {
  const configurar = (cambios: object) => servidor.pedir('configuracion.guardar', { ...valida, ...cambios }, crearToken());
  const MESA = 'mesa@gmail.com';
  const enMesa = (codigo: string, email?: string, cambios = {}) =>
    servidor.pedir('asistencia.registrar', persona(codigo, cambios), email && crearToken({ email }));

  it('limita los registros de cada celular en cada evento', () => {
    configurar({ maximoPorCelular: 2 });
    const evento = crearEvento();
    expect(registrar(evento.codigo, { documento: '1111' }).datos.restantes).toBe(1);
    const segundo = persona(evento.codigo, { documento: '2222' });
    expect(servidor.pedir('asistencia.registrar', segundo).datos.restantes).toBe(0);
    // Reintentar un envío ya guardado no choca con el límite.
    expect(servidor.pedir('asistencia.registrar', segundo).ok).toBe(true);
    expect(codigoDe(registrar(evento.codigo, { documento: '3333' }))).toBe('limite_equipo');
    expect(registrar(evento.codigo, { documento: '3333', equipoId: 'equipo-2' }).ok).toBe(true);
    expect(codigoDe(registrar(evento.codigo, { documento: '4444', equipoId: '' }))).toBe('datos_invalidos');
    expect(registrar(crearEvento().codigo, { documento: '1111' }).ok).toBe(true);
  });
  it('en la mesa solo registra el correo autorizado, sin límite por equipo', () => {
    configurar({ modoRegistro: 'mesa', correosMesa: ` ${MESA.toUpperCase()}; otra@gmail.com`, maximoPorCelular: 1 });
    const evento = crearEvento();
    expect(servidor.pedir('evento.ver', { codigo: evento.codigo }).datos.modo).toBe('mesa');
    expect(codigoDe(enMesa(evento.codigo))).toBe('sesion_invalida');
    expect(codigoDe(enMesa(evento.codigo, 'ajeno@gmail.com'))).toBe('sin_permiso');
    for (const documento of ['1111', '2222', '3333']) expect(enMesa(evento.codigo, MESA, { documento }).ok).toBe(true);
    expect(listar(evento.id)[0].registradoPor).toBe(MESA);
    expect(servidor.pedir('panel.ver', {}, crearToken()).datos.enMesa).toBe(3);
  });
  it('un evento puede apartarse de la regla general', () => {
    configurar({ correosMesa: MESA });
    expect(codigoDe(registrar(crearEvento({ modoRegistro: 'mesa' }).codigo))).toBe('sesion_invalida');
    configurar({ modoRegistro: 'mesa', correosMesa: MESA });
    expect(registrar(crearEvento({ modoRegistro: 'abierto' }).codigo).ok).toBe(true);
  });
  it('el correo de la mesa no da acceso al panel ni aparece en la configuración pública', () => {
    configurar({ correosMesa: MESA });
    const token = crearToken({ email: MESA });
    expect(servidor.pedir('mesa.ver', {}, token).datos.correo).toBe(MESA);
    expect(codigoDe(servidor.pedir('panel.ver', {}, token))).toBe('sin_permiso');
    expect(servidor.recibir('{"accion":"configuracion.ver"}')).not.toContain(MESA);
    expect(servidor.pedir('configuracion.completa', {}, crearToken()).datos.correosMesa).toBe(MESA);
  });
});

describe('administración de asistentes', () => {
  it('registra a mano sin GPS, con la autorización de la persona, y deja constancia', () => {
    const evento = crearEvento();
    const datos = { ...persona(''), eventoId: evento.id, latitud: undefined };
    expect(codigoDe(servidor.pedir('asistentes.agregar', { ...datos, autoriza: false }, crearToken()))).toBe('datos_invalidos');
    expect(servidor.pedir('asistentes.agregar', datos, crearToken()).ok).toBe(true);
    expect(listar(evento.id)[0]).toMatchObject({ ubicacion: 'manual', registradoPor: DUENO, distanciaM: null });
  });
  it('elimina solo el registro indicado', () => {
    const evento = crearEvento();
    registrar(evento.codigo, { documento: '1111' });
    registrar(evento.codigo, { documento: '2222' });
    const [primero] = listar(evento.id);
    servidor.pedir('asistentes.eliminar', { id: primero.id }, crearToken());
    expect(listar(evento.id).map((a: { documento: string }) => a.documento)).toEqual(['2222']);
    expect(codigoDe(servidor.pedir('asistentes.eliminar', { id: primero.id }, crearToken()))).toBe('no_existe');
    expect(codigoDe(servidor.pedir('asistentes.eliminar', {}, crearToken()))).toBe('no_existe');
  });
});

describe('dashboard', () => {
  it('cuenta asistencias, personas y recurrentes en el periodo', () => {
    const a = crearEvento({ nombre: 'A' });
    const b = crearEvento({ nombre: 'B', inicia: new Date(Date.now() - HORA / 2).toISOString() });
    registrar(a.codigo, { documento: '1111', nombre: 'Ana Gil' });
    registrar(b.codigo, { documento: '1111', nombre: 'Ana Gil' });
    registrar(b.codigo, { documento: '2222', nombre: 'Beto Paz', sexo: 'Hombre' });
    const panel = servidor.pedir('panel.ver', {}, crearToken()).datos;
    expect(panel).toMatchObject({ asistencias: 3, personas: 2, recurrentes: 1, sexos: { Mujer: 1, Hombre: 1 } });
    expect(panel.eventos.map((e: { nombre: string; asistentes: number }) => [e.nombre, e.asistentes])).toEqual([['B', 2], ['A', 1]]);
    expect(panel.frecuentes[0]).toEqual({ nombre: 'Ana Gil', eventos: 2 });
    const reciente = servidor.pedir('panel.ver', { desde: new Date(Date.now() - 0.75 * HORA).toISOString() }, crearToken()).datos;
    // Ana ya había venido a A, que queda fuera del periodo.
    expect(reciente).toMatchObject({ asistencias: 2, personas: 2, recurrentes: 1 });
    expect(reciente.eventos[0]).toMatchObject({ asistentes: 2, nuevos: 1 });
    expect(reciente.anterior).toEqual({ eventos: 1, asistencias: 1, personas: 1 });
    expect(panel.anterior).toBeNull();
  });
  it('resume las llegadas en hora de Colombia, los datos de contacto y lo que viene', () => {
    const evento = crearEvento();
    crearEvento({ nombre: 'Futuro', inicia: new Date(Date.now() + HORA).toISOString(), termina: new Date(Date.now() + 2 * HORA).toISOString() });
    registrar(evento.codigo, { celular: '3001234567' });
    const panel = servidor.pedir('panel.ver', {}, crearToken()).datos;
    const enColombia = (opciones: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat('en-US', { timeZone: 'America/Bogota', ...opciones }).format(new Date());
    const hora = Number(enColombia({ hour: 'numeric', hourCycle: 'h23' }));
    const dia = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(enColombia({ weekday: 'short' }));
    expect(panel).toMatchObject({ horas: { [hora]: 1 }, dias: { [dia]: 1 }, conCelular: 1, conCorreo: 0 });
    expect(panel.proximos.map((e: { nombre: string }) => e.nombre)).toEqual(['Futuro']);
    expect(panel.eventos[0]).toMatchObject({ responsable: 'Marta Ríos', tipo: 'Reunión general', nuevos: 1 });
  });
});

describe('solicitudes', () => {
  it('rechaza acciones desconocidas y cuerpos dañados', () => {
    expect(codigoDe(servidor.pedir('toString'))).toBe('accion_desconocida');
    expect(codigoDe(JSON.parse(servidor.recibir('{')))).toBe('solicitud_invalida');
  });
  it('no revela detalles internos cuando algo falla', () => {
    servidor.hojas.delete('Eventos');
    const respuesta = servidor.pedir('evento.ver', { codigo: 'X' });
    expect(respuesta.error).toEqual({ codigo: 'interno', mensaje: 'Algo falló en el servidor. Intenta de nuevo.' });
  });
});

describe('líderes', () => {
  const LUGAR = { departamento: 'Antioquia', ciudad: 'Rionegro', zonaTipo: 'Vereda', zonaNombre: 'La Mosca' };
  const PERFIL = { nombre: 'Rosa Díaz', documento: '900', celular: '3001112233', sector: 'Comercio', ...LUGAR };
  const crearLider = (cambios = {}) => servidor.pedir('lideres.guardar', { ...PERFIL, documento: '90001', correo: 'Rosa@gmail.com', ...cambios }, crearToken());
  const rosa = () => crearToken({ email: 'rosa@gmail.com' });
  const integrante = (cambios = {}) => ({
    nombre: 'Pedro Ruiz', documento: '1.020', celular: '3009998877', correo: '', sexo: 'Hombre', direccion: 'Finca El Sol', ...LUGAR,
    mayorDeEdad: true, autoriza: true, autorizacionVersion: 2, ...cambios,
  });

  it('un líder no entra al panel de administración y un administrador no usa las acciones de líder', () => {
    crearLider();
    expect(codigoDe(servidor.pedir('personas.listar', {}, rosa()))).toBe('sin_permiso');
    expect(codigoDe(servidor.pedir('panel.ver', {}, rosa()))).toBe('sin_permiso');
    for (const accion of ['lider.ver', 'lider.perfil', 'lider.panel', 'lider.personas', 'lider.guardarPersona', 'lider.eliminarPersona']) {
      expect(codigoDe(servidor.pedir(accion, {}))).toBe('sesion_invalida');
      expect(codigoDe(servidor.pedir(accion, {}, crearToken()))).toBe('sin_permiso');
    }
  });
  it('desactivarlo le quita el acceso de inmediato y conserva su listado', () => {
    const lider = crearLider().datos;
    servidor.pedir('lider.guardarPersona', integrante(), rosa());
    servidor.pedir('lideres.guardar', { ...lider, activo: false }, crearToken());
    expect(codigoDe(servidor.pedir('lider.ver', {}, rosa()))).toBe('sin_permiso');
    expect(servidor.pedir('personas.listar', {}, crearToken()).datos).toHaveLength(1);
    expect(codigoDe(servidor.pedir('lideres.eliminar', { id: lider.id }, crearToken()))).toBe('con_personas');
  });
  it('dos líderes no comparten correo, y sin personas se puede eliminar', () => {
    const { id } = crearLider().datos;
    expect(codigoDe(crearLider())).toBe('ya_registrado');
    expect(codigoDe(crearLider({ correo: 'sin-arroba' }))).toBe('datos_invalidos');
    expect(servidor.pedir('lideres.eliminar', { id }, crearToken()).ok).toBe(true);
    expect(servidor.pedir('lideres.listar', {}, crearToken()).datos).toEqual([]);
  });
  it('debe completar sus datos antes de agregar personas, y no puede cambiar su correo', () => {
    crearLider({ documento: '', celular: '', sector: '', departamento: '', ciudad: '', zonaTipo: '', zonaNombre: '' });
    expect(servidor.pedir('lider.ver', {}, rosa()).datos).toMatchObject({ correo: 'rosa@gmail.com', completo: false, sectores: [] });
    expect(codigoDe(servidor.pedir('lider.guardarPersona', integrante(), rosa()))).toBe('perfil_incompleto');
    expect(codigoDe(servidor.pedir('lider.perfil', { ...PERFIL, documento: '90001', ciudad: '' }, rosa()))).toBe('datos_invalidos');
    const { datos } = servidor.pedir('lider.perfil', { ...PERFIL, documento: '90001', correo: 'otra@gmail.com', activo: false }, rosa());
    expect(datos).toMatchObject({ correo: 'rosa@gmail.com', activo: true, completo: true, zonaNombre: 'La Mosca' });
    expect(servidor.pedir('lider.guardarPersona', integrante(), rosa()).ok).toBe(true);
  });
  it.each([
    ['sin ciudad', { ciudad: '' }], ['con una zona desconocida', { zonaTipo: 'Planeta' }], ['sin nombre de la vereda', { zonaNombre: '' }],
    ['menor de edad', { mayorDeEdad: false }], ['sin autorización', { autoriza: false }],
  ])('no agrega una persona %s', (_caso, cambios) => {
    crearLider();
    expect(codigoDe(servidor.pedir('lider.guardarPersona', integrante(cambios), rosa()))).toBe('datos_invalidos');
  });
  it('cada líder solo ve, corrige y elimina su propio listado', () => {
    crearLider();
    crearLider({ correo: 'luis@gmail.com', nombre: 'Luis Mora' });
    const luis = crearToken({ email: 'luis@gmail.com' });
    const persona = servidor.pedir('lider.guardarPersona', integrante({ zonaTipo: 'Casco urbano', zonaNombre: 'sobra' }), rosa()).datos;
    expect(persona).toMatchObject({ documento: '1020', lider: 'Rosa Díaz', zonaNombre: '' });
    expect(codigoDe(servidor.pedir('lider.guardarPersona', integrante(), rosa()))).toBe('ya_registrado');
    expect(servidor.pedir('lider.personas', {}, luis).datos).toEqual([]);
    expect(codigoDe(servidor.pedir('lider.guardarPersona', integrante({ id: persona.id, nombre: 'Cambiado' }), luis))).toBe('no_existe');
    expect(codigoDe(servidor.pedir('lider.eliminarPersona', { id: persona.id }, luis))).toBe('no_existe');
    expect(servidor.pedir('lider.guardarPersona', integrante({ id: persona.id, nombre: 'Pedro Ruiz Paz' }), rosa()).datos.nombre).toBe('Pedro Ruiz Paz');
    expect(servidor.pedir('lider.eliminarPersona', { id: persona.id }, rosa()).ok).toBe(true);
    expect(servidor.pedir('lider.personas', {}, rosa()).datos).toEqual([]);
  });
  it('el administrador corrige una persona sin moverla de listado, pero no agrega nuevas', () => {
    const lider = crearLider().datos;
    const persona = servidor.pedir('lider.guardarPersona', integrante(), rosa()).datos;
    expect(codigoDe(servidor.pedir('personas.guardar', integrante({ documento: '5555' }), crearToken()))).toBe('datos_invalidos');
    const { datos } = servidor.pedir('personas.guardar', integrante({ id: persona.id, celular: '3000000000' }), crearToken());
    expect(datos).toMatchObject({ celular: '3000000000', liderId: lider.id, lider: 'Rosa Díaz' });
  });
  it('el resumen cuenta repetidas y asistentes, y el del líder solo incluye lo suyo', () => {
    crearLider();
    crearLider({ correo: 'luis@gmail.com', nombre: 'Luis Mora', sector: 'Transporte' });
    const luis = crearToken({ email: 'luis@gmail.com' });
    servidor.pedir('lider.guardarPersona', integrante(), rosa());
    servidor.pedir('lider.guardarPersona', integrante(), luis);
    servidor.pedir('lider.guardarPersona', integrante({ documento: '3030', celular: '', ciudad: 'Medellín', sexo: 'Mujer' }), luis);
    registrar(crearEvento().codigo, { documento: '3030' });
    const todo = servidor.pedir('lideres.panel', {}, crearToken()).datos;
    expect(todo).toMatchObject({
      registros: 3, personas: 2, repetidas: 1, asistieron: 1, sinContacto: 1, conCelular: 2,
      sectores: { Comercio: 1, Transporte: 2 }, ciudades: { 'Rionegro, Antioquia': 2, 'Medellín, Antioquia': 1 }, zonas: { Vereda: 3 },
    });
    expect(todo.lideres.map((l: { personas: number }) => l.personas)).toEqual([1, 2]);
    const suyo = servidor.pedir('lider.panel', {}, luis).datos;
    expect(suyo).toMatchObject({ registros: 2, repetidas: 0, sectores: { Transporte: 2 } });
    expect(suyo.lideres).toHaveLength(1);
  });
  it('los sectores se eligen de la lista de Configuración y no son públicos', () => {
    crearLider();
    servidor.pedir('configuracion.guardar', { ...valida, sectores: 'Salud, Comercio\nSalud; ' }, crearToken());
    expect(servidor.pedir('lider.ver', {}, rosa()).datos.sectores).toEqual(['Salud', 'Comercio']);
    expect(servidor.pedir('configuracion.ver').datos).not.toHaveProperty('sectores');
  });
});

describe('ingreso con usuario y contraseña', () => {
  const clave = (letra: string) => letra.repeat(64);
  const crearLider = (cambios = {}) => servidor.pedir('lideres.guardar', { nombre: 'Rosa Díaz', usuario: 'Rosa.Diaz', clave: clave('a'), ...cambios }, crearToken());
  const crearAdmin = (cambios = {}, token = crearToken()) => servidor.pedir('administradores.guardar', { nombre: 'Luis Mora', usuario: 'luis', clave: clave('a'), ...cambios }, token);
  const entrar = (usuario: string, letra: string) => servidor.pedir('sesion.entrar', { usuario, clave: clave(letra) });
  const estrenar = (usuario: string, letra = 'b') => servidor.pedir('sesion.cambiarClave', { usuario, clave: clave('a'), nueva: clave(letra) }).datos.token as string;

  it('la contraseña temporal solo sirve para crear la definitiva', () => {
    expect(crearLider().datos).toMatchObject({ usuario: 'rosa.diaz', correo: '' });
    expect(entrar('ROSA.DIAZ ', 'a').datos).toEqual({ temporal: true });
    expect(codigoDe(servidor.pedir('sesion.cambiarClave', { usuario: 'rosa.diaz', clave: clave('a'), nueva: clave('a') }))).toBe('datos_invalidos');
    expect(servidor.pedir('lider.ver', {}, estrenar('rosa.diaz')).datos).toMatchObject({ nombre: 'Rosa Díaz', usuario: 'rosa.diaz' });
    expect(codigoDe(entrar('rosa.diaz', 'a'))).toBe('clave_incorrecta');
    expect(servidor.pedir('lider.ver', {}, entrar('rosa.diaz', 'b').datos.token).ok).toBe(true);
  });
  it('no guarda la clave recibida ni la muestra en ninguna respuesta', () => {
    const respuestas = JSON.stringify([crearLider(), servidor.pedir('lideres.listar', {}, crearToken()), crearAdmin(), servidor.pedir('administradores.listar', {}, crearToken())]);
    const [, , huella] = servidor.hojas.get('Cuentas')!.filas[1] as string[];
    expect(huella).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify([...servidor.hojas.values()].map((h) => h.filas))).not.toContain(clave('a'));
    expect(respuestas).not.toContain(huella);
    expect(respuestas).not.toContain(clave('a'));
  });
  it('bloquea tras cinco intentos, también con la clave correcta, hasta que el administrador la renueva', () => {
    const { id } = crearLider().datos;
    estrenar('rosa.diaz');
    for (let i = 0; i < 5; i++) expect(codigoDe(entrar('rosa.diaz', 'c'))).toBe('clave_incorrecta');
    expect(codigoDe(entrar('rosa.diaz', 'b'))).toBe('bloqueado');
    expect(codigoDe(servidor.pedir('sesion.cambiarClave', { usuario: 'rosa.diaz', clave: clave('b'), nueva: clave('d') }))).toBe('bloqueado');
    crearLider({ id, clave: clave('e') });
    expect(entrar('rosa.diaz', 'e').datos).toEqual({ temporal: true });
  });
  it('responde y bloquea igual si el usuario no existe', () => {
    for (let i = 0; i < 5; i++) expect(entrar('nadie', 'a').error).toEqual({ codigo: 'clave_incorrecta', mensaje: 'El usuario o la contraseña no son correctos.' });
    expect(codigoDe(entrar('nadie', 'a'))).toBe('bloqueado');
    expect(codigoDe(servidor.pedir('sesion.entrar', { usuario: 'rosa', clave: 'texto' }))).toBe('clave_incorrecta');
  });
  it('rechaza sesiones alteradas, vencidas o anteriores al cambio de contraseña', () => {
    crearLider();
    const token = estrenar('rosa.diaz');
    const [tipo, contenido, firma] = token.split('.');
    const con = (cambios: object) => Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(contenido, 'base64url').toString()), ...cambios })).toString('base64url');
    const firmada = (cambios: object) => `${tipo}.${con(cambios)}.${createHmac('sha256', servidor.propiedades.get('SECRETO_CUENTAS')!).update(`sesion:${con(cambios)}`).digest('hex')}`;
    expect(servidor.pedir('lider.ver', {}, firmada({})).ok).toBe(true);
    for (const falso of [firmada({ exp: Math.floor(Date.now() / 1000) - 1 }), `${tipo}.${con({ usuario: 'luis' })}.${firma}`, `${tipo}.${contenido}`, `${tipo}.${contenido}.`]) {
      expect(codigoDe(servidor.pedir('lider.ver', {}, falso))).toBe('sesion_invalida');
    }
    servidor.pedir('sesion.cambiarClave', { usuario: 'rosa.diaz', clave: clave('b'), nueva: clave('c') });
    expect(codigoDe(servidor.pedir('lider.ver', {}, token))).toBe('sesion_invalida');
  });
  it('un líder con usuario no entra al panel ni a la mesa, y al desactivarlo pierde el acceso', () => {
    const lider = crearLider().datos;
    const token = estrenar('rosa.diaz');
    expect(codigoDe(servidor.pedir('sesion.ver', {}, token))).toBe('sin_permiso');
    expect(codigoDe(servidor.pedir('mesa.ver', {}, token))).toBe('sin_permiso');
    crearLider({ id: lider.id, clave: '', activo: false });
    expect(codigoDe(servidor.pedir('lider.ver', {}, token))).toBe('sin_permiso');
  });
  it('un usuario no se repite entre líderes y administradores', () => {
    crearLider();
    expect(codigoDe(crearLider())).toBe('ya_registrado');
    expect(codigoDe(crearAdmin({ usuario: 'rosa.diaz' }))).toBe('ya_registrado');
    expect(codigoDe(crearAdmin({ usuario: 'con espacio' }))).toBe('datos_invalidos');
    expect(codigoDe(crearAdmin({ clave: '' }))).toBe('datos_invalidos');
  });
  it('se puede pasar de usuario a Google, y al eliminar la cuenta deja de existir', () => {
    const { id } = crearLider().datos;
    const token = estrenar('rosa.diaz');
    expect(crearLider({ id, usuario: '', clave: '', correo: 'rosa@gmail.com' }).datos).toMatchObject({ usuario: '', correo: 'rosa@gmail.com' });
    expect(codigoDe(servidor.pedir('lider.ver', {}, token))).toBe('sesion_invalida');
    expect(servidor.pedir('lider.ver', {}, crearToken({ email: 'rosa@gmail.com' })).ok).toBe(true);
    crearLider({ id });
    servidor.pedir('lideres.eliminar', { id }, crearToken());
    expect(codigoDe(entrar('rosa.diaz', 'a'))).toBe('clave_incorrecta');
    expect(servidor.hojas.get('Cuentas')!.filas).toHaveLength(1);
  });
  it('un administrador con usuario entra al panel, pero no cambia su acceso ni el de la cuenta dueña', () => {
    crearAdmin();
    const luis = estrenar('luis');
    expect(servidor.pedir('sesion.ver', {}, luis).datos).toEqual({ correo: 'luis', nombre: 'Luis Mora' });
    expect(codigoDe(servidor.pedir('administradores.eliminar', { id: 'luis' }, luis))).toBe('sin_permiso');
    expect(codigoDe(servidor.pedir('administradores.eliminar', { id: DUENO }, luis))).toBe('sin_permiso');
    expect(codigoDe(crearAdmin({ id: DUENO, usuario: 'otra' }, luis))).toBe('sin_permiso');
    expect(codigoDe(crearAdmin({ id: 'luis', clave: '', activo: false }, luis))).toBe('sin_permiso');
    expect(crearAdmin({ usuario: '', clave: '', correo: 'ana@gmail.com', nombre: 'Ana Gil' }, luis).datos).toMatchObject({ id: 'ana@gmail.com', propietario: false });
    expect(servidor.pedir('sesion.ver', {}, crearToken({ email: 'ana@gmail.com' })).ok).toBe(true);
    expect(servidor.pedir('administradores.eliminar', { id: 'luis' }, crearToken()).ok).toBe(true);
    expect(codigoDe(servidor.pedir('sesion.ver', {}, luis))).toBe('sesion_invalida');
    expect(servidor.pedir('administradores.listar', {}, crearToken()).datos.map((a: { id: string }) => a.id)).toEqual([DUENO, 'ana@gmail.com']);
  });
});
