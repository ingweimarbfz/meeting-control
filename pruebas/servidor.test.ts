import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { crearServidor, crearToken, DUENO } from './google-simulado';

let servidor: ReturnType<typeof crearServidor>;
beforeEach(() => { servidor = crearServidor(); });

const codigoDe = (respuesta: { error?: { codigo: string } }) => respuesta.error?.codigo;
const valida = {
  nombre: 'Encuentros',
  lema: 'Cerca de ti',
  correoDatos: 'datos@ejemplo.com',
  logo: '',
  colorPrincipal: '#1D4E9E',
  colorBotones: '#14202B',
  textoAutorizacion: 'Autorizo el registro.',
  textoListados: 'Autorizo el listado.',
  mostrarContacto: true,
  usarUbicacion: true,
  usarFoto: true,
  mediosConvocatoria: 'Redes sociales, Radio',
  editarAsistentes: true,
  editarPersonas: true,
  modoRegistro: 'abierto',
  maximoPorCelular: 0,
};

describe('instalar', () => {
  it('crea las pestañas y deja a quien instala como administrador', () => {
    expect([...servidor.hojas.keys()]).toEqual(['Eventos', 'Asistentes', 'Lideres', 'Personas', 'Listas', 'Configuracion', 'Administradores', 'Requisitos', 'Cargos', 'Jefes', 'Personal', 'Contratos', 'Soportes', 'Chequeos', 'Vacaciones']);
    expect(servidor.hojas.get('Administradores')!.filas[1]).toEqual([DUENO, '', 'si', '', '', '', '']);
  });
  it('agrega las columnas nuevas y cambia el color inicial anterior sin perder datos', () => {
    const evento = crearEvento();
    const eventos = servidor.hojas.get('Eventos')!;
    eventos.filas = eventos.filas.map((fila) => fila.slice(0, 14));
    servidor.pedir('configuracion.guardar', { ...valida, colorPrincipal: '#0B6068' }, crearToken());
    servidor.instalar();
    expect(eventos.filas[0].slice(14)).toEqual(['responsable', 'modo_registro', 'pide_ubicacion', 'pide_foto', 'pide_medio', 'emoji']);
    const [guardado] = servidor.pedir('eventos.listar', {}, crearToken()).datos;
    expect(guardado).toMatchObject({ nombre: evento.nombre, responsable: '', modoRegistro: '', pideUbicacion: true, pideFoto: false });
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
    expect(servidor.pedir('sesion.ver', {}, crearToken())).toMatchObject({
      ok: true, datos: { correo: DUENO, nombre: 'Dueña Ñandú', total: true, lider: null },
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
  it.each(['convocatoria.ver', 'usuarios.modulos', 'lideres.sectores', 'configuracion.completa', 'panel.ver', 'eventos.listar', 'eventos.guardar', 'eventos.cerrar', 'asistentes.listar', 'asistentes.agregar', 'asistentes.editar', 'asistentes.eliminar', 'asistentes.foto',
    'administradores.listar', 'administradores.guardar', 'administradores.eliminar', 'administradores.invitar', 'lideres.invitar', 'lideres.listar', 'lideres.guardar', 'lideres.eliminar', 'lideres.panel', 'lideres.repetidas', 'avisos.ver', 'listados.ver', 'listas.guardar', 'listas.eliminar', 'personas.guardar', 'personas.eliminar',
    'personal.ver', 'personal.resumen', 'personal.avisos', 'contratos.guardar', 'contratos.eliminar', 'contratos.archivo', 'soportes.guardar', 'soportes.eliminar', 'soportes.verificar', 'soportes.archivo', 'chequeos.guardar', 'chequeos.eliminar', 'vacaciones.calcular', 'vacaciones.guardar', 'vacaciones.eliminar', 'personal.guardar', 'personal.eliminar', 'cargos.ver', 'cargos.guardar', 'cargos.eliminar', 'requisitos.guardar', 'requisitos.eliminar', 'jefes.guardar', 'jefes.eliminar'])(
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
      codigo: evento.codigo, nombre: 'Encuentro', emoji: '', lugar: 'Salón', direccion: 'Calle 5',
      inicia: evento.inicia, termina: evento.termina, estado: 'abierto', pideCodigo: true, pideUbicacion: true, pideFoto: false, medios: [], modo: 'abierto', maximoPorCelular: 0,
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
    // El puesto es al azar: se fija para que esta solicitud no caiga sobre una de las que esperan.
    const guardarEnCache = servidor.cache.set.bind(servidor.cache);
    servidor.cache.set = (clave, valor) => guardarEnCache(clave.startsWith('cola_') ? 'cola_9' : clave, valor);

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
  it('corrige los datos solo si está encendido en Configuración, y deja constancia', () => {
    const evento = crearEvento();
    registrar(evento.codigo, { documento: '1111' });
    registrar(evento.codigo, { documento: '2222' });
    const [antes] = listar(evento.id);
    const editar = (cambios: object) => servidor.pedir('asistentes.editar', { ...antes, ...cambios, autorizacionVersion: 9 }, crearToken());
    expect(codigoDe(editar({ nombre: 'Nombre Corregido' }))).toBe('sin_permiso');
    servidor.pedir('configuracion.guardar', valida, crearToken());
    expect(codigoDe(editar({ documento: '22.22' }))).toBe('ya_registrado');
    expect(codigoDe(editar({ correo: 'x' }))).toBe('datos_invalidos');
    expect(codigoDe(editar({ id: 'otro' }))).toBe('no_existe');
    const guardado = editar({ nombre: 'Nombre Corregido', documento: '3333', hora: 'x', ubicacion: 'manual' }).datos;
    expect(guardado).toEqual({ ...antes, nombre: 'Nombre Corregido', documento: '3333', actualizadoPor: DUENO, actualizadoEn: expect.any(String) });
    expect(listar(evento.id)[0]).toEqual(guardado);
    const { filas } = servidor.hojas.get('Asistentes')!;
    expect(filas[1][filas[0].indexOf('autorizacion_version')]).toBe('1');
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
  const crearLista = (token = rosa(), cambios = {}) => servidor.pedir('lider.guardarLista', { nombre: '', ...LUGAR, ...cambios }, token);
  const agregar = (cambios = {}, token = rosa()) => {
    const [lista] = servidor.pedir('lider.listados', {}, token).datos?.listas ?? [];
    return servidor.pedir('lider.guardarPersona', integrante({ listaId: lista?.id ?? crearLista(token).datos?.id, ...cambios }), token);
  };
  const integrante = (cambios = {}) => ({
    nombre: 'Pedro Ruiz', documento: '1.020', celular: '3009998877', correo: '', sexo: 'Hombre', direccion: 'Finca El Sol', ...LUGAR,
    mayorDeEdad: true, autoriza: true, autorizacionVersion: 2, ...cambios,
  });

  it('un líder no entra al panel de administración y un administrador no usa las acciones de líder', () => {
    crearLider();
    expect(codigoDe(servidor.pedir('listados.ver', {}, rosa()))).toBe('sin_permiso');
    expect(codigoDe(servidor.pedir('panel.ver', {}, rosa()))).toBe('sin_permiso');
    for (const accion of ['lider.ver', 'lider.perfil', 'lider.panel', 'lider.repetidas', 'lider.avisos', 'lider.listados', 'lider.guardarLista', 'lider.eliminarLista', 'lider.guardarPersona', 'lider.eliminarPersona']) {
      expect(codigoDe(servidor.pedir(accion, {}))).toBe('sesion_invalida');
      expect(codigoDe(servidor.pedir(accion, {}, crearToken()))).toBe('sin_permiso');
    }
  });
  it('desactivarlo le quita el acceso de inmediato y conserva su listado', () => {
    const lider = crearLider().datos;
    agregar();
    servidor.pedir('lideres.guardar', { ...lider, activo: false }, crearToken());
    expect(codigoDe(servidor.pedir('lider.ver', {}, rosa()))).toBe('sin_permiso');
    expect(servidor.pedir('listados.ver', {}, crearToken()).datos.personas).toHaveLength(1);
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
    expect(codigoDe(agregar())).toBe('perfil_incompleto');
    expect(codigoDe(servidor.pedir('lider.perfil', { ...PERFIL, documento: '90001', ciudad: '' }, rosa()))).toBe('datos_invalidos');
    const { datos } = servidor.pedir('lider.perfil', { ...PERFIL, documento: '90001', correo: 'otra@gmail.com', activo: false }, rosa());
    expect(datos).toMatchObject({ correo: 'rosa@gmail.com', activo: true, completo: true, zonaNombre: 'La Mosca' });
    expect(agregar().ok).toBe(true);
  });
  it.each([
    ['sin ciudad', { ciudad: '' }], ['con una zona desconocida', { zonaTipo: 'Planeta' }], ['sin nombre de la vereda', { zonaNombre: '' }],
    ['menor de edad', { mayorDeEdad: false }], ['sin autorización', { autoriza: false }],
  ])('no agrega una persona %s', (_caso, cambios) => {
    crearLider();
    expect(codigoDe(agregar(cambios, rosa()))).toBe('datos_invalidos');
  });
  it('cada líder solo ve, corrige y elimina su propio listado', () => {
    crearLider();
    crearLider({ correo: 'luis@gmail.com', nombre: 'Luis Mora' });
    const luis = crearToken({ email: 'luis@gmail.com' });
    const persona = agregar({ zonaTipo: 'Casco urbano', zonaNombre: 'sobra' }, rosa()).datos;
    expect(persona).toMatchObject({ documento: '1020', lider: 'Rosa Díaz', zonaNombre: '' });
    expect(codigoDe(agregar())).toBe('ya_registrado');
    expect(servidor.pedir('lider.listados', {}, luis).datos.personas).toEqual([]);
    expect(codigoDe(agregar({ id: persona.id, nombre: 'Cambiado' }, luis))).toBe('no_existe');
    expect(codigoDe(servidor.pedir('lider.eliminarPersona', { id: persona.id }, luis))).toBe('no_existe');
    expect(agregar({ id: persona.id, nombre: 'Pedro Ruiz Paz' }, rosa()).datos.nombre).toBe('Pedro Ruiz Paz');
    expect(servidor.pedir('lider.eliminarPersona', { id: persona.id }, rosa()).ok).toBe(true);
    expect(servidor.pedir('lider.listados', {}, rosa()).datos.personas).toEqual([]);
  });
  it('el administrador corrige una persona sin moverla de listado, pero no agrega nuevas', () => {
    const lider = crearLider().datos;
    const persona = agregar().datos;
    expect(codigoDe(servidor.pedir('personas.guardar', integrante({ documento: '5555' }), crearToken()))).toBe('datos_invalidos');
    const { datos } = servidor.pedir('personas.guardar', integrante({ id: persona.id, listaId: persona.listaId, celular: '3000000000' }), crearToken());
    expect(datos).toMatchObject({ celular: '3000000000', liderId: lider.id, lider: 'Rosa Díaz' });
    servidor.pedir('configuracion.guardar', { ...valida, editarPersonas: false }, crearToken());
    const cambio = integrante({ id: persona.id, listaId: persona.listaId, celular: '3111111111' });
    expect(codigoDe(servidor.pedir('personas.guardar', cambio, crearToken()))).toBe('sin_permiso');
    expect(servidor.pedir('lider.guardarPersona', cambio, rosa()).datos.celular).toBe('3111111111');
  });
  it('el resumen cuenta repetidas y asistentes, y el del líder solo incluye lo suyo', () => {
    crearLider();
    crearLider({ correo: 'luis@gmail.com', nombre: 'Luis Mora', sector: 'Transporte' });
    const luis = crearToken({ email: 'luis@gmail.com' });
    agregar();
    agregar({}, luis);
    agregar({ documento: '3030', celular: '', ciudad: 'Medellín', sexo: 'Mujer' }, luis);
    registrar(crearEvento().codigo, { documento: '3030' });
    const todo = servidor.pedir('lideres.panel', {}, crearToken()).datos;
    expect(todo).toMatchObject({
      registros: 3, personas: 2, repetidas: 1, asistieron: 1, sinContacto: 1, conCelular: 2,
      sectores: { Comercio: 1, Transporte: 2 }, ciudades: { 'Rionegro, Antioquia': 2, 'Medellín, Antioquia': 1 }, zonas: { Vereda: 3 },
    });
    expect(todo.lideres.map((l: { personas: number }) => l.personas)).toEqual([1, 2]);
    const suyo = servidor.pedir('lider.panel', {}, luis).datos;
    expect(suyo).toMatchObject({ registros: 2, repetidas: 1, sectores: { Transporte: 2 } });
    expect(suyo.lideres).toHaveLength(1);
  });
  it('un líder tiene varias listas, con el nombre del lugar si no escribe otro, y pasa personas entre ellas', () => {
    crearLider();
    const barrio = crearLista(rosa(), { zonaTipo: 'Barrio', zonaNombre: '7 de Agosto' }).datos;
    const morena = crearLista(rosa(), { zonaTipo: 'Corregimiento', zonaNombre: 'La Morena' }).datos;
    expect([barrio.nombre, morena.nombre]).toEqual(['Barrio 7 de Agosto', 'Corregimiento La Morena']);
    expect(crearLista(rosa(), { zonaTipo: 'Casco urbano' }).datos.nombre).toBe('Casco urbano de Rionegro');
    expect(codigoDe(crearLista(rosa(), { nombre: 'barrio 7 de AGOSTO' }))).toBe('ya_registrado');
    const persona = agregar({ listaId: barrio.id }).datos;
    expect(agregar({ listaId: morena.id }).error.mensaje).toContain('«Barrio 7 de Agosto»');
    expect(codigoDe(agregar({ listaId: '', documento: '7777' }))).toBe('datos_invalidos');
    expect(codigoDe(servidor.pedir('lider.eliminarLista', { id: barrio.id }, rosa()))).toBe('con_personas');
    expect(agregar({ id: persona.id, listaId: morena.id }).datos.listaId).toBe(morena.id);
    expect(servidor.pedir('lider.eliminarLista', { id: barrio.id }, rosa()).ok).toBe(true);
    const { listas } = servidor.pedir('lider.listados', {}, rosa()).datos;
    expect(listas.map((l: { nombre: string; personas: number }) => [l.nombre, l.personas])).toEqual([['Casco urbano de Rionegro', 0], ['Corregimiento La Morena', 1]]);
    expect(servidor.pedir('lideres.panel', {}, crearToken()).datos.listas).toHaveLength(2);
  });
  it('un líder no alcanza las listas de otro, y el administrador puede crear una a su nombre', () => {
    const { id } = crearLider().datos;
    crearLider({ correo: 'luis@gmail.com', nombre: 'Luis Mora' });
    const luis = crearToken({ email: 'luis@gmail.com' });
    const lista = crearLista().datos;
    expect(codigoDe(crearLista(luis, { id: lista.id }))).toBe('no_existe');
    expect(codigoDe(servidor.pedir('lider.eliminarLista', { id: lista.id }, luis))).toBe('no_existe');
    expect(codigoDe(agregar({ listaId: lista.id }, luis))).toBe('datos_invalidos');
    // Un líder no puede crear listas a nombre de otro.
    expect(crearLista(luis, { liderId: id, nombre: 'Otra' }).datos.liderId).not.toBe(id);
    const delAdmin = (liderId: string) => servidor.pedir('listas.guardar', { ...LUGAR, nombre: 'Jóvenes', liderId }, crearToken());
    expect(codigoDe(delAdmin('otro'))).toBe('datos_invalidos');
    expect(delAdmin(id).datos).toMatchObject({ liderId: id, nombre: 'Jóvenes', personas: 0 });
    expect(servidor.pedir('lideres.eliminar', { id }, crearToken()).ok).toBe(true);
    expect(servidor.pedir('listados.ver', {}, crearToken()).datos.listas).toHaveLength(2);
  });
  it('corregir el lugar de una lista cambia el de sus personas, salvo el de quien vive en otro lado', () => {
    crearLider();
    const lista = crearLista().datos;
    agregar();
    agregar({ documento: '2020', zonaNombre: 'El Tablazo' });
    expect(crearLista(rosa(), { ...lista, zonaNombre: 'La Mosquita' }).datos.personas).toBe(2);
    const { personas } = servidor.pedir('lider.listados', {}, rosa()).datos;
    expect(personas.map((p: { zonaNombre: string }) => p.zonaNombre)).toEqual(['El Tablazo', 'La Mosquita']);
    expect(personas[1]).toMatchObject({ nombre: 'Pedro Ruiz', documento: '1020', sexo: 'Hombre', listaId: lista.id });
  });
  it('instalar reparte por lugar a las personas que ya estaban, una sola vez', () => {
    crearLider();
    agregar();
    agregar({ documento: '2020' });
    agregar({ documento: '3030', ciudad: 'Marinilla' });
    const personas = servidor.hojas.get('Personas')!;
    personas.filas = personas.filas.map((fila) => fila.slice(0, 17));
    servidor.hojas.delete('Listas');
    servidor.instalar();
    servidor.instalar();
    const { datos } = servidor.pedir('lider.listados', {}, rosa());
    expect(datos.listas.map((l: { nombre: string; personas: number }) => [l.nombre, l.personas])).toEqual([['Vereda La Mosca', 2], ['Vereda La Mosca, Marinilla', 1]]);
    expect(datos.personas).toHaveLength(3);
  });
  it('los sectores se eligen de la lista de Configuración y no son públicos', () => {
    crearLider();
    servidor.pedir('configuracion.guardar', { ...valida, sectores: 'Salud, Comercio\nSalud; ' }, crearToken());
    expect(servidor.pedir('lider.ver', {}, rosa()).datos.sectores).toEqual(['Salud', 'Comercio']);
    expect(servidor.pedir('configuracion.ver').datos).not.toHaveProperty('sectores');
  });
});

describe('administradores', () => {
  const guardar = (cambios = {}, token = crearToken()) => servidor.pedir('administradores.guardar', { nombre: 'Ana Gil', correo: 'Ana@gmail.com', ...cambios }, token);
  const ana = () => crearToken({ email: 'ana@gmail.com' });

  it('uno nuevo entra de inmediato y pierde el acceso al desactivarlo o eliminarlo', () => {
    expect(guardar().datos).toMatchObject({ correo: 'ana@gmail.com', nombre: 'Ana Gil', activo: true, propietario: false });
    expect(servidor.pedir('sesion.ver', {}, ana()).datos).toMatchObject({ correo: 'ana@gmail.com', nombre: 'Ana Gil', total: true, lider: null });
    guardar({ anterior: 'ana@gmail.com', activo: false });
    expect(codigoDe(servidor.pedir('sesion.ver', {}, ana()))).toBe('sin_permiso');
    expect(servidor.pedir('administradores.eliminar', { correo: 'ana@gmail.com' }, crearToken()).ok).toBe(true);
    expect(servidor.pedir('administradores.listar', {}, crearToken()).datos).toMatchObject([{ correo: DUENO, nombre: '', activo: true, propietario: true, total: true, lider: false }]);
  });
  it('no repite correos ni acepta datos incompletos', () => {
    guardar();
    expect(codigoDe(guardar())).toBe('ya_registrado');
    for (const correo of ['sin-arroba', 'uno,dos@gmail.com']) expect(codigoDe(guardar({ correo }))).toBe('datos_invalidos');
    expect(codigoDe(guardar({ correo: 'otra@gmail.com', nombre: '' }))).toBe('datos_invalidos');
    expect(codigoDe(guardar({ anterior: 'nadie@gmail.com', correo: 'otra@gmail.com' }))).toBe('no_existe');
  });
  it('nadie quita el acceso de la cuenta dueña ni el propio', () => {
    guardar();
    for (const correo of [DUENO, 'ana@gmail.com']) {
      expect(codigoDe(servidor.pedir('administradores.eliminar', { correo }, ana()))).toBe('sin_permiso');
      expect(codigoDe(guardar({ anterior: correo, correo, activo: false }, ana()))).toBe('sin_permiso');
      expect(codigoDe(guardar({ anterior: correo, correo: 'otra@gmail.com' }, ana()))).toBe('sin_permiso');
    }
  });
});

describe('correo de ingreso', () => {
  const SITIO = 'https://ejemplo.github.io/web/';
  const crear = (cambios = {}) => servidor.pedir('administradores.guardar', { nombre: 'Ana <b>Gil</b>', correo: 'ana@gmail.com', ...cambios }, crearToken());
  const invitar = (sitio = SITIO) => servidor.pedir('administradores.invitar', { correo: 'ana@gmail.com', sitio }, crearToken());

  it('lleva el nombre de la organización, el rol, la cuenta y el enlace, sin dejar pasar HTML', () => {
    servidor.pedir('configuracion.guardar', { ...valida, lema: 'Juntos <i>avanzamos</i>' }, crearToken());
    crear();
    expect(invitar().datos).toEqual({ correo: 'ana@gmail.com' });
    const [correo] = servidor.correos;
    expect(correo).toMatchObject({ to: 'ana@gmail.com', name: 'Encuentros', subject: 'Tu acceso a Encuentros está listo', replyTo: 'datos@ejemplo.com' });
    expect(correo.htmlBody).toContain(`href="${SITIO}#/admin"`);
    expect(correo.htmlBody).toContain('Ana &#60;b&#62;Gil&#60;/b&#62;');
    expect(correo.htmlBody).toContain(valida.colorPrincipal);
    expect(correo.body).toContain(`${SITIO}#/admin`);
    expect(correo.htmlBody).toContain('Juntos &#60;i&#62;avanzamos&#60;/i&#62;');
    expect(correo.body).toContain('Encuentros\nJuntos <i>avanzamos</i>');
    // El logo inicial no depende de imágenes, que muchos buzones bloquean.
    expect(correo.htmlBody).not.toContain('<img');
    expect(correo.inlineImages).toBeUndefined();
  });
  it('al líder le llega su propio enlace, y usa el logo de Configuración', () => {
    const logo = `data:image/png;base64,${Buffer.from('mi logo').toString('base64')}`;
    servidor.pedir('configuracion.guardar', { ...valida, logo }, crearToken());
    const { id } = servidor.pedir('lideres.guardar', { nombre: 'Rosa Díaz', correo: 'rosa@gmail.com' }, crearToken()).datos;
    expect(servidor.pedir('lideres.invitar', { id, sitio: SITIO }, crearToken()).ok).toBe(true);
    expect(servidor.correos[0].body).toContain(`${SITIO}#/lider`);
    expect(Buffer.from(servidor.correos[0].inlineImages.logo.bytes).toString()).toBe('mi logo');
  });
  it('no sale a cuentas inactivas o que no existen, ni con un enlace extraño', () => {
    expect(codigoDe(invitar())).toBe('no_existe');
    crear();
    for (const sitio of ['javascript:alert(1)', 'http://ejemplo.com/', 'https://ejemplo.com/"onclick="x', '']) expect(codigoDe(invitar(sitio))).toBe('datos_invalidos');
    crear({ anterior: 'ana@gmail.com', activo: false });
    expect(codigoDe(invitar())).toBe('datos_invalidos');
    expect(servidor.correos).toEqual([]);
  });
  it('avisa si se acabó el cupo del día o si Google no pudo enviarlo', () => {
    crear();
    servidor.estado.fallaElCorreo = true;
    expect(codigoDe(invitar())).toBe('correo_fallido');
    servidor.estado.cupoDeCorreos = 0;
    expect(codigoDe(invitar())).toBe('sin_cupo');
  });
});

describe('ubicación y fotografía', () => {
  const FOTO = 'data:image/jpeg;base64,/9j/AAAA';
  const SIN_GPS = { latitud: undefined, longitud: undefined, precision: undefined };
  const configurar = (cambios = {}) => servidor.pedir('configuracion.guardar', { ...valida, ...cambios }, crearToken());
  const verEvento = (codigo: string) => servidor.pedir('evento.ver', { codigo }).datos;
  const verFoto = (id: string) => servidor.pedir('asistentes.foto', { id }, crearToken());
  const enHojas = () => [...servidor.librosDeFotos.values()].flatMap((h) => h.filas);

  it.each([
    [true, true], [true, false], [false, true], [false, false],
  ])('el evento pide solo lo elegido: ubicación %s, fotografía %s', (pideUbicacion, pideFoto) => {
    const evento = crearEvento({ pideUbicacion, pideFoto });
    expect(verEvento(evento.codigo)).toMatchObject({ pideUbicacion, pideFoto });
    const completo = { foto: FOTO, ...(!pideUbicacion && SIN_GPS) };
    expect(codigoDe(registrar(evento.codigo, { ...completo, ...SIN_GPS }))).toBe(pideUbicacion ? 'sin_ubicacion' : undefined);
    expect(codigoDe(registrar(evento.codigo, { ...completo, foto: undefined, documento: '2222' }))).toBe(pideFoto ? 'sin_foto' : undefined);
    expect(registrar(evento.codigo, { ...completo, documento: '3333' }).ok).toBe(true);
    expect(listar(evento.id).at(-1)).toMatchObject({ conFoto: pideFoto, ubicacion: pideUbicacion ? 'en_sitio' : 'sin_pedir' });
  });
  it('no guarda lo que el evento no pidió', () => {
    const evento = crearEvento({ pideUbicacion: false });
    registrar(evento.codigo, { foto: FOTO });
    const [columnas, fila] = servidor.hojas.get('Asistentes')!.filas;
    for (const columna of ['latitud', 'longitud', 'distancia_m', 'foto_libro']) expect(fila[columnas.indexOf(columna)]).toBe('');
    expect(enHojas()).toEqual([]);
  });
  it('lo apagado en Configuración no se pide, ni en eventos ya creados, y vuelve al encenderlo', () => {
    const { codigo } = crearEvento({ pideFoto: true });
    configurar({ usarUbicacion: false, usarFoto: false });
    expect(verEvento(codigo)).toMatchObject({ pideUbicacion: false, pideFoto: false });
    expect(registrar(codigo, SIN_GPS).ok).toBe(true);
    configurar();
    expect(verEvento(codigo)).toMatchObject({ pideUbicacion: true, pideFoto: true });
  });
  it('el punto del mapa solo es obligatorio si se pide ubicación', () => {
    const sinPunto = nuevoEvento({ latitud: null, longitud: null });
    const guardar = (cambios = {}) => servidor.pedir('eventos.guardar', { ...sinPunto, ...cambios }, crearToken());
    expect(codigoDe(guardar())).toBe('datos_invalidos');
    expect(guardar({ pideUbicacion: false }).datos).toMatchObject({ latitud: null, longitud: null, pideUbicacion: false });
    // Con la ubicación apagada en general, el formulario no la muestra; al encenderla el evento sigue sin pedirla.
    configurar({ usarUbicacion: false });
    const { codigo } = guardar().datos;
    configurar();
    expect(verEvento(codigo).pideUbicacion).toBe(false);
  });
  it('solo un administrador ve la fotografía, y se borra con la persona', () => {
    const evento = crearEvento({ pideFoto: true });
    registrar(evento.codigo, { foto: FOTO });
    registrar(evento.codigo, { foto: `${FOTO}BBBB`, documento: '2222' });
    const [una, otra] = listar(evento.id);
    expect(JSON.stringify(una)).not.toContain('base64');
    expect(codigoDe(servidor.pedir('asistentes.foto', { id: una.id }))).toBe('sesion_invalida');
    expect(verFoto(otra.id).datos).toEqual({ foto: `${FOTO}BBBB` });
    servidor.pedir('asistentes.eliminar', { id: una.id }, crearToken());
    expect(enHojas()).toEqual([[otra.id, `${FOTO}BBBB`]]);
    expect(verFoto(otra.id).ok).toBe(true);
    expect(codigoDe(verFoto(una.id))).toBe('no_existe');
  });
  it('al apagarlas en Configuración, lo ya guardado se sigue viendo', () => {
    const evento = crearEvento({ pideFoto: true });
    registrar(evento.codigo, { foto: FOTO });
    configurar({ usarUbicacion: false, usarFoto: false });
    const [una] = listar(evento.id);
    expect(una).toMatchObject({ conFoto: true, ubicacion: 'en_sitio', distanciaM: 0 });
    expect(verFoto(una.id).datos).toEqual({ foto: FOTO });
  });
  it('un reintento o un documento repetido no guardan otra fotografía', () => {
    const { codigo } = crearEvento({ pideFoto: true });
    const id = randomUUID();
    registrar(codigo, { id, foto: FOTO });
    expect(registrar(codigo, { id, foto: FOTO }).datos.numero).toBe(1);
    expect(codigoDe(registrar(codigo, { foto: FOTO }))).toBe('ya_registrado');
    expect(enHojas()).toHaveLength(1);
  });
  it.each([
    ['que no es imagen', 'data:text/html;base64,AAAA'],
    ['muy pesada', `data:image/jpeg;base64,${'A'.repeat(45000)}`],
    ['que no es texto', 5],
  ])('rechaza una fotografía %s', (_caso, foto) => {
    expect(codigoDe(registrar(crearEvento({ pideFoto: true }).codigo, { foto }))).toBe('datos_invalidos');
  });
  it('empieza otro libro cuando el actual se llena o alguien lo borra', () => {
    const { id, codigo } = crearEvento({ pideFoto: true });
    registrar(codigo, { foto: FOTO, documento: '1111' });
    servidor.librosDeFotos.get('fotos-1')!.filas.push(...Array.from({ length: 500 }, () => ['x', 'x']));
    registrar(codigo, { foto: FOTO, documento: '2222' });
    expect([...servidor.librosDeFotos.keys()]).toEqual(['fotos-1', 'fotos-2']);
    servidor.librosDeFotos.delete('fotos-2');
    expect(registrar(codigo, { foto: FOTO, documento: '3333' }).ok).toBe(true);
    const [primera, segunda, tercera] = listar(id);
    expect([primera, segunda, tercera].map((a) => verFoto(a.id).ok)).toEqual([true, false, true]);
    expect(servidor.pedir('asistentes.eliminar', { id: segunda.id }, crearToken()).ok).toBe(true);
  });
  it('en el registro manual la fotografía es opcional', () => {
    const { id } = crearEvento({ pideFoto: true });
    const agregar = (cambios = {}) => servidor.pedir('asistentes.agregar', { ...persona('', cambios), eventoId: id }, crearToken());
    expect(agregar().ok).toBe(true);
    agregar({ documento: '2222', foto: FOTO });
    expect(listar(id).map((a: { conFoto: boolean }) => a.conFoto)).toEqual([false, true]);
  });
});

describe('registro en listas por QR y personas repetidas', () => {
  const LUGAR = { departamento: 'Antioquia', ciudad: 'Rionegro', zonaTipo: 'Vereda', zonaNombre: 'La Mosca' };
  const token = (correo: string) => crearToken({ email: `${correo}@gmail.com` });
  const crearLider = (correo: string, nombre: string) => servidor.pedir('lideres.guardar', {
    nombre, correo: `${correo}@gmail.com`, documento: '90001', celular: '3001112233', sector: 'Salud', ...LUGAR,
  }, crearToken()).datos;
  const crearLista = (correo: string, cambios = {}) => servidor.pedir('lider.guardarLista', {
    nombre: '', ...LUGAR, cierra: new Date(Date.now() + HORA).toISOString(), ...cambios,
  }, token(correo)).datos;
  const inscribir = (codigo: string, cambios = {}) => servidor.pedir('lista.registrar', {
    id: randomUUID(), codigo, nombre: 'Ana Torres', documento: '1.020', celular: '3009998877', correo: '', sexo: 'Mujer', direccion: '', ...LUGAR,
    mayorDeEdad: true, autoriza: true, autorizacionVersion: 1, ...cambios,
  });
  beforeEach(() => { crearLider('rosa', 'Rosa Díaz'); crearLider('luis', 'Luis Mora'); });

  it('cualquiera se registra con el código, sin ver nada de los demás', () => {
    const lista = crearLista('rosa');
    const publica = servidor.pedir('lista.ver', { codigo: ` ${lista.codigo.toLowerCase()}` }).datos;
    expect(publica).toEqual({ codigo: lista.codigo, nombre: 'Vereda La Mosca', lider: 'Rosa Díaz', ...LUGAR, cierra: lista.cierra, abierta: true });
    expect(Object.keys(inscribir(lista.codigo).datos)).toEqual(['hora']);
    const [persona] = servidor.pedir('lider.listados', {}, token('rosa')).datos.personas;
    expect(persona).toMatchObject({ nombre: 'Ana Torres', documento: '1020', listaId: lista.id, porQr: true, tambienEn: [] });
    expect(codigoDe(inscribir('NADA22'))).toBe('lista_no_existe');
    expect(codigoDe(servidor.pedir('lista.ver', { codigo: '' }))).toBe('lista_no_existe');
  });
  it('un reintento no duplica, y el mismo documento no entra dos veces con el mismo líder', () => {
    const { codigo } = crearLista('rosa');
    const otra = crearLista('rosa', { nombre: 'Otra' });
    const id = randomUUID();
    expect(inscribir(codigo, { id }).ok && inscribir(codigo, { id }).ok).toBe(true);
    expect(codigoDe(inscribir(otra.codigo))).toBe('ya_registrado');
    expect(servidor.pedir('lider.listados', {}, token('rosa')).datos.personas).toHaveLength(1);
  });
  it.each([
    ['sin autorización', { autoriza: false }], ['menor de edad', { mayorDeEdad: false }], ['sin ciudad', { ciudad: '' }], ['sin identificador', { id: 'x' }],
  ])('no registra a una persona %s', (_caso, cambios) => {
    expect(codigoDe(inscribir(crearLista('rosa').codigo, cambios))).toBe('datos_invalidos');
  });
  it('al cerrar y volver a abrir la lista, el código es el mismo', () => {
    const lista = crearLista('rosa');
    const cambiar = (cierra: string) => crearLista('rosa', { ...lista, cierra });
    expect(cambiar(new Date(Date.now() - 1000).toISOString()).codigo).toBe(lista.codigo);
    expect(codigoDe(inscribir(lista.codigo))).toBe('lista_cerrada');
    expect(cambiar('').cierra).toBe('');
    expect(servidor.pedir('lista.ver', { codigo: lista.codigo }).datos.abierta).toBe(false);
    expect(cambiar(new Date(Date.now() + HORA).toISOString()).codigo).toBe(lista.codigo);
    expect(inscribir(lista.codigo).ok).toBe(true);
    expect(servidor.pedir('lider.guardarLista', { ...lista, cierra: 'mañana' }, token('rosa')).error.codigo).toBe('datos_invalidos');
    // Una web anterior no envía la fecha.
    expect(Date.parse(crearLista('rosa', { ...lista, cierra: undefined }).cierra)).toBeGreaterThan(Date.now());
  });
  it('la lista de un líder inactivo no recibe registros', () => {
    const { codigo } = crearLista('rosa');
    const [, lider] = servidor.pedir('lideres.listar', {}, crearToken()).datos;
    servidor.pedir('lideres.guardar', { ...lider, activo: false }, crearToken());
    expect(codigoDe(inscribir(codigo))).toBe('lista_cerrada');
  });
  it('instalar da un código a las listas que no tenían', () => {
    crearLista('rosa');
    crearLista('luis');
    const listas = servidor.hojas.get('Listas')!;
    listas.filas = listas.filas.map((fila) => fila.slice(0, 8));
    servidor.instalar();
    const codigos = () => servidor.pedir('listados.ver', {}, crearToken()).datos.listas.map((l: { codigo: string }) => l.codigo);
    const antes = codigos();
    expect(new Set(antes).size).toBe(2);
    expect(antes[0]).toMatch(/^[A-Z2-9]{6}$/);
    servidor.instalar();
    expect(codigos()).toEqual(antes);
  });
  it('cruza por documento las listas de varios líderes, y cada líder solo ve el nombre de los otros', () => {
    const rosa = crearLista('rosa');
    const luis = crearLista('luis', { nombre: 'Jóvenes' });
    inscribir(rosa.codigo);
    inscribir(rosa.codigo, { documento: '3030', nombre: 'Solo Rosa' });
    inscribir(luis.codigo, { documento: '1020', nombre: 'Ana Torres Gil', celular: '3110000000' });
    const todo = servidor.pedir('lideres.repetidas', {}, crearToken()).datos;
    expect(todo).toHaveLength(1);
    expect(todo[0]).toMatchObject({ documento: '1020', apariciones: [{ lider: 'Rosa Díaz', lista: 'Vereda La Mosca' }, { lider: 'Luis Mora', lista: 'Jóvenes', celular: '3110000000' }] });
    const [suya] = servidor.pedir('lider.repetidas', {}, token('luis')).datos;
    expect(suya.nombre).toBe('Ana Torres Gil');
    expect(Object.keys(suya.apariciones[0])).toEqual(['liderId', 'lider']);
    expect(JSON.stringify(suya)).not.toContain('3009998877');
    expect(servidor.pedir('lider.panel', {}, token('rosa')).datos.repetidas).toBe(1);
    const personas = servidor.pedir('lider.listados', {}, token('rosa')).datos.personas;
    expect(personas.map((p: { tambienEn: string[] }) => p.tambienEn)).toEqual([[], ['Luis Mora']]);
  });
  it('avisa al administrador y a los líderes, y el aviso cambia si aparece otro líder', () => {
    crearLider('sara', 'Sara Paz');
    const listas = ['rosa', 'luis', 'sara'].map((correo) => crearLista(correo));
    const avisos = (accion: string, quien?: string) => servidor.pedir(accion, {}, quien ? token(quien) : crearToken()).datos.avisos;
    const repetidas = (lista: { tipo: string }[]) => lista.filter((a) => a.tipo === 'repetida');
    inscribir(listas[0].codigo);
    expect(avisos('avisos.ver')).toMatchObject([{ tipo: 'nueva', titulo: 'Ana Torres se registró por QR' }]);
    inscribir(listas[1].codigo);
    expect(repetidas(avisos('avisos.ver'))).toMatchObject([{ id: 'repetida-1020-2', titulo: 'Ana Torres está con 2 líderes', mensaje: 'Doc. 1020: Rosa Díaz, Luis Mora' }]);
    expect(repetidas(avisos('lider.avisos', 'rosa'))).toMatchObject([{ titulo: 'Ana Torres también está con otro líder', mensaje: 'Doc. 1020: Luis Mora' }]);
    expect(avisos('lider.avisos', 'sara')).toEqual([]);
    inscribir(listas[2].codigo);
    expect(repetidas(avisos('avisos.ver'))[0]).toMatchObject({ id: 'repetida-1020-3' });
  });
  it('al agregar a mano a alguien que ya tiene otro líder, la respuesta lo dice', () => {
    inscribir(crearLista('rosa').codigo);
    const { id } = crearLista('luis');
    const { datos } = servidor.pedir('lider.guardarPersona', {
      listaId: id, nombre: 'Ana Torres', documento: '1020', celular: '', correo: '', sexo: 'Mujer', direccion: '', ...LUGAR, mayorDeEdad: true, autoriza: true, autorizacionVersion: 1,
    }, token('luis'));
    expect(datos).toMatchObject({ porQr: false, tambienEn: ['Rosa Díaz'] });
  });
});

describe('permisos por módulo', () => {
  const ana = () => crearToken({ email: 'ana@gmail.com' });
  const usuario = (cambios = {}, token = crearToken()) => servidor.pedir('administradores.guardar', { nombre: 'Ana Gil', correo: 'ana@gmail.com', ...cambios }, token);
  const limitar = (permisos: Record<string, string>, cambios = {}) => usuario({ total: false, permisos, ...cambios });

  it('cada quien solo entra a sus módulos y con su nivel', () => {
    expect(limitar({ eventos: 'ver', asistentes: 'editar', dashboard: 'editar', inventado: 'editar', lideres: 'todo' }).datos).toMatchObject({
      total: false, permisos: { dashboard: 'ver', eventos: 'ver', asistentes: 'editar' },
    });
    expect(servidor.pedir('sesion.ver', {}, ana()).datos.permisos).toEqual({ dashboard: 'ver', eventos: 'ver', asistentes: 'editar' });
    expect(servidor.pedir('eventos.listar', {}, ana()).ok).toBe(true);
    expect(codigoDe(servidor.pedir('eventos.guardar', nuevoEvento(), ana()))).toBe('sin_permiso');
    expect(codigoDe(servidor.pedir('asistentes.eliminar', { id: 'x' }, ana()))).toBe('no_existe');
    ['listados.ver', 'lideres.listar', 'lideres.repetidas', 'avisos.ver', 'configuracion.completa'].forEach((accion) => {
      expect(codigoDe(servidor.pedir(accion, {}, ana()))).toBe('sin_permiso');
    });
  });
  it('sin permisos, o con la celda dañada, no alcanza ningún módulo', () => {
    limitar({});
    const codigos = () => ['panel.ver', 'eventos.listar', 'listados.ver'].map((accion) => codigoDe(servidor.pedir(accion, {}, ana())));
    expect(codigos()).toEqual(Array(3).fill('sin_permiso'));
    const hoja = servidor.hojas.get('Administradores')!;
    hoja.filas.at(-1)![5] = '{eventos';
    expect(codigos()).toEqual(Array(3).fill('sin_permiso'));
  });
  it('solo el acceso total reparte permisos, aunque tenga todos los módulos', () => {
    limitar(Object.fromEntries(servidor.pedir('usuarios.modulos', {}, crearToken()).datos.map((m: { clave: string }) => [m.clave, 'editar'])));
    expect(servidor.pedir('listados.ver', {}, ana()).ok).toBe(true);
    ['administradores.listar', 'administradores.eliminar', 'administradores.invitar', 'usuarios.modulos'].forEach((accion) => {
      expect(codigoDe(servidor.pedir(accion, {}, ana()))).toBe('sin_permiso');
    });
    expect(codigoDe(usuario({ anterior: 'ana@gmail.com', total: true }, ana()))).toBe('sin_permiso');
  });
  it('los administradores anteriores conservan el acceso total, y nadie se cambia el suyo', () => {
    expect(usuario().datos.total).toBe(true);
    expect(codigoDe(usuario({ anterior: 'ana@gmail.com', total: false, permisos: {} }, ana()))).toBe('sin_permiso');
    expect(codigoDe(servidor.pedir('administradores.guardar', { anterior: DUENO, correo: DUENO, nombre: 'Dueña', total: false, permisos: {} }, ana()))).toBe('sin_permiso');
    // Una web anterior no envía los permisos.
    limitar({ eventos: 'ver' }, { anterior: 'ana@gmail.com' });
    expect(usuario({ anterior: 'ana@gmail.com' }).datos).toMatchObject({ total: false, permisos: { eventos: 'ver' } });
  });
  it('un administrador puede ser también líder, incluso quien se marca a sí mismo', () => {
    const propia = { anterior: DUENO, correo: DUENO, nombre: 'Dueña Ñandú', total: true };
    expect(servidor.pedir('administradores.guardar', { ...propia, lider: true }, crearToken()).datos.lider).toBe(true);
    const { lider } = servidor.pedir('sesion.ver', {}, crearToken()).datos;
    expect(lider).toMatchObject({ nombre: 'Dueña Ñandú', completo: false });
    expect(servidor.pedir('lider.listados', {}, crearToken()).datos.lideres).toEqual([{ id: lider.id, nombre: 'Dueña Ñandú' }]);
    servidor.pedir('administradores.guardar', { ...propia, lider: false }, crearToken());
    expect(servidor.pedir('sesion.ver', {}, crearToken()).datos.lider).toBeNull();
    expect(codigoDe(servidor.pedir('lider.listados', {}, crearToken()))).toBe('sin_permiso');
    // Al volver a marcarlo recupera al mismo líder, con sus listas.
    servidor.pedir('administradores.guardar', { ...propia, lider: true }, crearToken());
    expect(servidor.pedir('sesion.ver', {}, crearToken()).datos.lider.id).toBe(lider.id);
  });
  it('al cambiar el correo de un usuario, el líder sigue a la cuenta nueva', () => {
    limitar({}, { lider: true });
    expect(limitar({}, { anterior: 'ana@gmail.com', correo: 'ana.gil@gmail.com' }).datos).toMatchObject({ correo: 'ana.gil@gmail.com', lider: true });
    expect(codigoDe(servidor.pedir('lider.ver', {}, ana()))).toBe('sin_permiso');
    expect(servidor.pedir('lider.ver', {}, crearToken({ email: 'ana.gil@gmail.com' })).ok).toBe(true);
  });
  it('el correo de ingreso de un usuario limitado no lo presenta como administrador', () => {
    limitar({ eventos: 'ver' });
    servidor.pedir('administradores.invitar', { correo: 'ana@gmail.com', sitio: 'https://ejemplo.com/' }, crearToken());
    expect(servidor.correos.at(-1)!.body).toContain('Rol: Usuario del panel');
  });
});

describe('medios de convocatoria', () => {
  const abrir = () => {
    servidor.pedir('configuracion.guardar', { ...valida, mediosConvocatoria: 'Radio, Un amigo, Radio, Otro' }, crearToken());
    return crearEvento({ pideMedio: true });
  };
  const ver = () => servidor.pedir('convocatoria.ver', {}, crearToken()).datos;

  it('la pregunta solo aparece en los eventos que la activan, con las opciones de la configuración', () => {
    const evento = abrir();
    expect(servidor.pedir('evento.ver', { codigo: evento.codigo }).datos.medios).toEqual(['Radio', 'Un amigo', 'Un líder', 'Otro']);
    const sin = crearEvento();
    expect(servidor.pedir('evento.ver', { codigo: sin.codigo }).datos.medios).toEqual([]);
    registrar(sin.codigo, { medio: 'Radio', medioDetalle: '' });
    expect(listar(sin.id)[0].medio).toBe('');
  });
  it('exige una respuesta, y el nombre si fue un líder', () => {
    const { codigo, id } = abrir();
    expect(codigoDe(registrar(codigo, { medio: '' }))).toBe('datos_invalidos');
    expect(codigoDe(registrar(codigo, { medio: 'Un líder', medioDetalle: ' ' }))).toBe('datos_invalidos');
    expect(registrar(codigo, { medio: 'Un líder', medioDetalle: 'Rosa  Díaz' }).ok).toBe(true);
    expect(listar(id)[0]).toMatchObject({ medio: 'Un líder', medioDetalle: 'Rosa Díaz' });
  });
  it('acepta una web anterior, una opción que ya no existe y el registro manual sin respuesta', () => {
    const { codigo, id } = abrir();
    expect(registrar(codigo, { documento: '1111' }).ok).toBe(true);
    expect(registrar(codigo, { documento: '2222', medio: 'Prensa', medioDetalle: 'x' }).ok).toBe(true);
    expect(servidor.pedir('asistentes.agregar', { ...persona(codigo, { documento: '3333', medio: '' }), eventoId: id }, crearToken()).ok).toBe(true);
    expect(listar(id).map((a: { medio: string; medioDetalle: string }) => [a.medio, a.medioDetalle]).sort()).toEqual([['', ''], ['', ''], ['Otro', 'Prensa']]);
  });
  it('una web anterior no apaga la pregunta al editar el evento', () => {
    const { pideMedio, ...anterior } = abrir();
    expect(pideMedio).toBe(true);
    expect(servidor.pedir('eventos.guardar', anterior, crearToken()).datos.pideMedio).toBe(true);
    expect(servidor.pedir('eventos.guardar', { ...anterior, pideMedio: false }, crearToken()).datos.pideMedio).toBe(false);
  });
  it('suma las respuestas por evento y reconoce a los líderes registrados', () => {
    const lider = (nombre: string, correo: string, documento: string) => servidor.pedir('lideres.guardar', {
      nombre, correo, documento, celular: '', sector: '', departamento: '', ciudad: '', zonaTipo: '', zonaNombre: '',
    }, crearToken());
    lider('Rosa María Díaz', 'rosa@gmail.com', '9001');
    lider('Juan Pérez Gil', 'juan@gmail.com', '9002');
    lider('Juan Pérez Mora', 'juan2@gmail.com', '9003');
    const { codigo, id } = abrir();
    crearEvento();
    const respuestas = [['Radio', ''], ['Radio', ''], ['Un líder', 'rosa diaz'], ['Un líder', 'juan perez'], ['Un líder', 'Rosa'], ['Otro', 'Perifoneo']];
    respuestas.forEach(([medio, medioDetalle], i) => registrar(codigo, { documento: `500${i}`, medio, medioDetalle }));
    registrar(codigo, { documento: '6000' });
    expect(ver()).toEqual([{
      id, nombre: expect.any(String), emoji: '', inicia: expect.any(String), asistentes: 7,
      medios: { Radio: 2, 'Un líder': 3, Otro: 1 },
      lideres: [{ nombre: 'Rosa María Díaz', registrado: true }, { nombre: 'juan perez', registrado: false }, { nombre: 'Rosa', registrado: false }],
      otros: ['Perifoneo'],
    }]);
  });
});

describe('emoji del evento', () => {
  it('se guarda, sale en el registro y en el panel, y se puede quitar', () => {
    const evento = crearEvento({ emoji: '👩🏽‍🏫' });
    expect(evento.emoji).toBe('👩🏽‍🏫');
    expect(servidor.pedir('evento.ver', { codigo: evento.codigo }).datos.emoji).toBe('👩🏽‍🏫');
    expect(servidor.pedir('eventos.guardar', { ...evento, emoji: '' }, crearToken()).datos.emoji).toBe('');
  });
  it.each(['🎉', '❤️', '🇨🇴', '🍽️', '⭐', ''])('acepta "%s"', (emoji) => {
    expect(crearEvento({ emoji }).emoji).toBe(emoji);
  });
  it.each(['Fiesta', '🎉🎉', '7', '=1+1', '<b>'])('rechaza "%s"', (emoji) => {
    expect(codigoDe(servidor.pedir('eventos.guardar', nuevoEvento({ emoji }), crearToken()))).toBe('datos_invalidos');
  });
  it('una web anterior no lo borra al editar el evento', () => {
    const { emoji, ...anterior } = crearEvento({ emoji: '🎄' });
    expect(emoji).toBe('🎄');
    expect(servidor.pedir('eventos.guardar', anterior, crearToken()).datos.emoji).toBe('🎄');
  });
});

describe('talento humano', () => {
  const admin = () => crearToken();
  const ana = () => crearToken({ email: 'ana@gmail.com' });
  const autorizar = (nivel: string, equipos?: unknown, cambios = {}) =>
    servidor.pedir('administradores.guardar', { nombre: 'Ana Gil', correo: 'ana@gmail.com', total: false, permisos: { personal: nivel }, equipos, ...cambios }, admin());
  const crear = (accion: string, datos: object) => servidor.pedir(accion, datos, admin()).datos;
  const preparar = () => ({
    cargo: crear('cargos.guardar', { nombre: 'Asistente administrativo' }),
    norte: crear('jefes.guardar', { nombre: 'Luis Vega', dependencia: 'Oficina norte' }),
    sur: crear('jefes.guardar', { nombre: 'Marta Ruiz' }),
  });
  let documento = 7000;
  const ficha = (cargoId: string, jefeId: string, cambios = {}) => ({
    tipoDocumento: 'CC', documento: String(documento++), nombres: 'Carla', apellidos: 'Mejía', sexo: 'Mujer', estado: 'Activo',
    cargoId, jefeId, autoriza: true, ...cambios,
  });
  const guardar = (datos: object, token = admin()) => servidor.pedir('personal.guardar', datos, token);
  const nombres = (token: string) => servidor.pedir('personal.ver', {}, token).datos.personas.map((p: { documento: string }) => p.documento);

  it('trae requisitos iniciales, que no vuelven si se borran', () => {
    const { requisitos } = servidor.pedir('cargos.ver', {}, admin()).datos;
    expect(requisitos.length).toBeGreaterThan(5);
    requisitos.forEach(({ id }: { id: string }) => servidor.pedir('requisitos.eliminar', { id }, admin()));
    servidor.instalar();
    expect(servidor.pedir('cargos.ver', {}, admin()).datos.requisitos).toEqual([]);
  });
  it('un cargo guarda sus requisitos y descarta los que no existen', () => {
    const requisito = crear('requisitos.guardar', { nombre: 'Licencia de conducción', seccion: 'Documentos', meses: 36 });
    expect(requisito).toMatchObject({ meses: 36, todos: false, activo: true });
    const cargo = crear('cargos.guardar', { nombre: 'Conductor', requisitos: { [requisito.id]: 'obligatorio', inventado: 'obligatorio' } });
    expect(cargo.requisitos).toEqual({ [requisito.id]: 'obligatorio' });
    expect(codigoDe(servidor.pedir('cargos.guardar', { nombre: 'conductor' }, admin()))).toBe('ya_registrado');
    expect(codigoDe(servidor.pedir('requisitos.eliminar', { id: requisito.id }, admin()))).toBe('en_uso');
  });
  it('crea y corrige una hoja de vida sin repetir documento', () => {
    const { cargo, norte } = preparar();
    const datos = ficha(cargo.id, norte.id);
    const creada = guardar(datos).datos;
    expect(creada).toMatchObject({ nombres: 'Carla', cargoId: cargo.id, jefeId: norte.id, actualizadoPor: DUENO });
    expect(guardar({ ...creada, eps: 'Nueva EPS' }).datos).toMatchObject({ id: creada.id, eps: 'Nueva EPS' });
    expect(codigoDe(guardar(datos))).toBe('ya_registrado');
    expect(codigoDe(servidor.pedir('cargos.eliminar', { id: cargo.id }, admin()))).toBe('en_uso');
    expect(codigoDe(servidor.pedir('jefes.eliminar', { id: norte.id }, admin()))).toBe('en_uso');
    expect(servidor.pedir('personal.eliminar', { id: creada.id }, admin()).ok).toBe(true);
    expect(servidor.pedir('cargos.eliminar', { id: cargo.id }, admin()).ok).toBe(true);
  });
  it.each([
    ['sin autorización de datos', { autoriza: false }], ['menor de edad', { nacimiento: `${new Date().getFullYear() - 17}-01-01` }],
    ['fecha que no existe', { ingreso: '2026-02-30' }], ['sin cargo', { cargoId: '' }], ['jefe inventado', { jefeId: 'x' }],
    ['estado inventado', { estado: 'Otro' }], ['tipo de documento inventado', { tipoDocumento: 'TI' }],
  ])('rechaza una hoja de vida: %s', (_caso, cambios) => {
    const { cargo, norte } = preparar();
    expect(codigoDe(guardar(ficha(cargo.id, norte.id, cambios)))).toBe('datos_invalidos');
  });
  it('un cargo inactivo no se asigna a nadie nuevo, pero lo conserva quien lo tiene', () => {
    const { cargo, norte } = preparar();
    const creada = guardar(ficha(cargo.id, norte.id)).datos;
    servidor.pedir('cargos.guardar', { ...cargo, activo: false }, admin());
    expect(guardar({ ...creada, profesion: 'Abogada' }).ok).toBe(true);
    expect(codigoDe(guardar(ficha(cargo.id, norte.id)))).toBe('datos_invalidos');
  });
  it('quien no tiene equipos asignados no ve a nadie, aunque tenga el módulo', () => {
    const { cargo, norte } = preparar();
    guardar(ficha(cargo.id, norte.id));
    expect(autorizar('ver').datos.equipos).toEqual([]);
    expect(nombres(ana())).toEqual([]);
    autorizar('ver', 'todos', { anterior: 'ana@gmail.com' });
    expect(nombres(ana())).toHaveLength(1);
    servidor.hojas.get('Administradores')!.filas.at(-1)![6] = '{dañada';
    expect(nombres(ana())).toEqual([]);
  });
  it('cada autorizado solo alcanza a sus equipos, con su nivel', () => {
    const { cargo, norte, sur } = preparar();
    const suya = guardar(ficha(cargo.id, norte.id)).datos;
    const ajena = guardar(ficha(cargo.id, sur.id)).datos;
    autorizar('ver', [norte.id]);
    expect(nombres(ana())).toEqual([suya.documento]);
    expect(servidor.pedir('personal.ver', {}, ana()).datos.jefes.map((j: { id: string }) => j.id)).toEqual([norte.id]);
    expect(codigoDe(guardar({ ...suya, eps: 'Sura' }, ana()))).toBe('sin_permiso');
    autorizar('editar', [norte.id], { anterior: 'ana@gmail.com' });
    expect(guardar({ ...suya, eps: 'Sura' }, ana()).datos).toMatchObject({ eps: 'Sura', actualizadoPor: 'ana@gmail.com' });
    expect(guardar(ficha(cargo.id, norte.id), ana()).ok).toBe(true);
    expect(codigoDe(guardar(ficha(cargo.id, sur.id), ana()))).toBe('datos_invalidos');
    expect(codigoDe(guardar({ ...suya, jefeId: sur.id }, ana()))).toBe('datos_invalidos');
    expect(codigoDe(guardar({ ...ajena, jefeId: norte.id }, ana()))).toBe('no_existe');
    const repetida = guardar(ficha(cargo.id, norte.id, { documento: ajena.documento }), ana());
    expect(codigoDe(repetida)).toBe('ya_registrado');
    expect(repetida.error.mensaje).not.toContain(ajena.apellidos);
    expect(codigoDe(servidor.pedir('personal.eliminar', { id: suya.id }, ana()))).toBe('sin_permiso');
    expect(codigoDe(servidor.pedir('cargos.ver', {}, ana()))).toBe('sin_permiso');
  });
  describe('contratos y soportes', () => {
    const PDF = { tipo: 'application/pdf', contenido: Buffer.from('%PDF-1.4 ejemplo').toString('base64') };
    const dia = (dias: number) => new Date(Date.now() - 5 * 3600000 + dias * 86400000).toISOString().slice(0, 10);
    const conPersona = () => {
      const catalogo = preparar();
      return { ...catalogo, persona: guardar(ficha(catalogo.cargo.id, catalogo.norte.id)).datos };
    };
    const contrato = (personaId: string, cambios = {}, token = admin()) =>
      servidor.pedir('contratos.guardar', { personaId, tipo: 'Prestación de servicios', inicia: dia(-60), termina: dia(60), ...cambios }, token);
    const soporte = (personaId: string, cambios = {}, token = admin()) =>
      servidor.pedir('soportes.guardar', { personaId, nombre: 'Curso de archivo', seccion: 'Estudios', archivo: PDF, ...cambios }, token);
    const requisito = (nombre: string) => servidor.pedir('cargos.ver', {}, admin()).datos.requisitos.find((r: { nombre: string }) => r.nombre.startsWith(nombre));
    type Exigido = { id: string; nombre: string; valor?: string; observacion?: string };
    const chequeo = (personaId: string, cambiar = (punto: Exigido): object => ({ id: punto.id, valor: 'cumple' }), cambios = {}, token = admin()) => {
      const { personas } = servidor.pedir('personal.ver', {}, admin()).datos;
      const puntos = personas.find((p: { id: string }) => p.id === personaId).cumplimiento.requisitos.map(cambiar);
      return servidor.pedir('chequeos.guardar', { personaId, fecha: dia(0), puntos, ...cambios }, token);
    };
    const vacaciones = (personaId: string, cambios = {}, token = admin()) =>
      servidor.pedir('vacaciones.guardar', { personaId, tipo: 'Disfrute', inicia: dia(5), dias: 5, ...cambios }, token);
    const guardados = () => [...servidor.drive.values()].filter((a) => a.parents && !a.trashed);

    it.each([
      ['en curso', [[-60, 60]], 'vigente'], ['termina hoy', [[-60, 0]], 'por_vencer'], ['terminó ayer', [[-60, -1]], 'vencido'],
      ['a 30 días', [[-60, 30]], 'por_vencer'], ['a 31 días', [[-60, 31]], 'vigente'], ['solo futuro', [[5, 60]], 'por_iniciar'],
      ['por terminar y ya renovado', [[-60, 10], [11, 90]], 'vigente'], ['por terminar y renovado con pausa', [[-60, 10], [20, 90]], 'por_vencer'],
      ['uno vencido y uno en curso', [[-10, -1], [-60, 60]], 'vigente'],
    ])('estado del contrato: %s', (_caso, fechas, estado) => {
      const { persona } = conPersona();
      expect(persona.contrato.estado).toBe('sin_contrato');
      const respuestas = fechas.map(([inicia, termina]) => contrato(persona.id, { inicia: dia(inicia), termina: dia(termina) }).datos);
      expect(respuestas.at(-1).contrato.estado).toBe(estado);
    });
    it('un contrato a término indefinido no exige fin, los demás sí', () => {
      const { persona, cargo } = conPersona();
      const { contratos } = contrato(persona.id, { tipo: 'Término indefinido', termina: '' }).datos;
      expect(contratos[0]).toMatchObject({ estado: 'vigente', termina: '', cargo: cargo.nombre, conArchivo: false });
      for (const cambios of [{ termina: '' }, { termina: dia(-90) }, { inicia: '' }, { tipo: 'Otro inventado' }, { horas: 200 }, { inicia: '2026-02-30' }]) {
        expect(codigoDe(contrato(persona.id, cambios))).toBe('datos_invalidos');
      }
    });
    it('el soporte va a la carpeta privada y se puede volver a ver', () => {
      const { persona } = conPersona();
      const { soportes } = soporte(persona.id).datos;
      expect(guardados()).toMatchObject([{ name: `${persona.documento} - Curso de archivo.pdf`, parents: ['drive-1'] }]);
      expect(JSON.stringify(soportes)).not.toContain('drive-');
      expect(servidor.pedir('soportes.archivo', { personaId: persona.id, id: soportes[0].id }, admin()).datos).toEqual(PDF);
    });
    it.each([
      ['sin archivo', { archivo: undefined }], ['otro formato', { archivo: { tipo: 'text/html', contenido: 'PGI+' } }],
      ['un formato que no corresponde', { archivo: { tipo: 'application/pdf', contenido: 'PGI+' } }],
      ['muy pesado', { archivo: { ...PDF, contenido: PDF.contenido.padEnd(7000000, 'A') } }],
      ['expedición futura', { expedido: '2999-01-01' }], ['vence antes de expedirse', { expedido: '2026-02-01', vence: '2026-01-01' }],
      ['sección inventada', { seccion: 'x' }], ['sin nombre', { nombre: '' }], ['requisito inventado', { requisitoId: 'x' }],
    ])('rechaza un soporte: %s', (_caso, cambios) => {
      const { persona } = conPersona();
      expect(codigoDe(soporte(persona.id, cambios))).toBe('datos_invalidos');
      expect(guardados()).toEqual([]);
    });
    it('el cumplimiento sube con cada requisito y baja cuando vence', () => {
      const { persona } = conPersona();
      const { obligatorios, porcentaje } = persona.cumplimiento;
      expect([obligatorios, porcentaje]).toEqual([11, 0]);
      const estadoDe = (p: typeof persona, id: string) => p.cumplimiento.requisitos.find((r: { id: string }) => r.id === id).estado;
      const rut = requisito('RUT');
      const fiscales = requisito('Antecedentes fiscales');
      soporte(persona.id, { requisitoId: rut.id });
      expect(codigoDe(soporte(persona.id, { requisitoId: fiscales.id }))).toBe('datos_invalidos');
      const vencido = soporte(persona.id, { requisitoId: fiscales.id, expedido: dia(-200) }).datos;
      expect([estadoDe(vencido, rut.id), estadoDe(vencido, fiscales.id), vencido.cumplimiento.cumplidos]).toEqual(['vigente', 'vencido', 1]);
      const renovado = soporte(persona.id, { requisitoId: fiscales.id, expedido: dia(0) }).datos;
      expect([estadoDe(renovado, fiscales.id), renovado.cumplimiento.cumplidos]).toEqual(['vigente', 2]);
      expect(renovado.soportes.filter((s: { reemplazado: boolean }) => s.reemplazado)).toHaveLength(1);
      expect(codigoDe(servidor.pedir('requisitos.eliminar', { id: rut.id }, admin()))).toBe('en_uso');
    });
    it('calcula el vencimiento por meses sin pasarse de mes', () => {
      const { persona } = conPersona();
      const { id } = crear('requisitos.guardar', { nombre: 'Curso corto', seccion: 'Estudios', meses: 1, todos: true });
      expect(soporte(persona.id, { requisitoId: id, expedido: '2026-01-31' }).datos.soportes[0].vence).toBe('2026-02-28');
    });
    it('al reemplazar o eliminar, el archivo anterior va a la papelera', () => {
      const { persona } = conPersona();
      const { id } = soporte(persona.id).datos.soportes[0];
      const verificar = () => servidor.pedir('soportes.verificar', { personaId: persona.id, id, verificado: true }, admin()).datos.soportes[0];
      expect(verificar().verificadoPor).toBe(DUENO);
      expect(soporte(persona.id, { id, archivo: undefined, notas: 'Corregido' }).datos.soportes[0]).toMatchObject({ notas: 'Corregido', verificadoPor: '' });
      expect(guardados()).toHaveLength(1);
      soporte(persona.id, { id });
      expect(guardados()).toHaveLength(1);
      expect(servidor.pedir('soportes.eliminar', { personaId: persona.id, id }, admin()).datos.soportes).toEqual([]);
      expect(guardados()).toEqual([]);
    });
    it('borrar la hoja de vida borra sus contratos, sus soportes y sus archivos, y nada más', () => {
      const { persona, cargo, norte } = conPersona();
      const otra = guardar(ficha(cargo.id, norte.id)).datos;
      chequeo(persona.id); soporte(persona.id); soporte(persona.id); contrato(persona.id, { archivo: PDF }); soporte(otra.id);
      expect(guardados()).toHaveLength(4);
      servidor.pedir('personal.eliminar', { id: persona.id }, admin());
      expect(guardados()).toHaveLength(1);
      expect(servidor.hojas.get('Chequeos')!.filas.slice(1).flat().join('')).toBe('');
      const { personas } = servidor.pedir('personal.ver', {}, admin()).datos;
      expect(personas.map((p: { soportes: unknown[] }) => p.soportes.length)).toEqual([1]);
    });
    it('nadie alcanza los archivos de otro equipo, y solo ver no permite cambiarlos', () => {
      const { persona, cargo, norte, sur } = conPersona();
      const ajena = guardar(ficha(cargo.id, sur.id)).datos;
      const suyo = soporte(persona.id).datos.soportes[0];
      const deOtro = soporte(ajena.id).datos.soportes[0];
      const pedir = (accion: string, datos: object) => servidor.pedir(accion, datos, ana());
      autorizar('ver', [norte.id]);
      expect(pedir('soportes.archivo', { personaId: persona.id, id: suyo.id }).ok).toBe(true);
      expect(codigoDe(pedir('soportes.archivo', { personaId: ajena.id, id: deOtro.id }))).toBe('no_existe');
      expect(codigoDe(pedir('soportes.archivo', { personaId: persona.id, id: deOtro.id }))).toBe('no_existe');
      for (const accion of ['soportes.guardar', 'soportes.eliminar', 'soportes.verificar', 'contratos.guardar', 'contratos.eliminar']) {
        expect(codigoDe(pedir(accion, { personaId: persona.id, id: suyo.id }))).toBe('sin_permiso');
      }
      autorizar('editar', [norte.id], { anterior: 'ana@gmail.com' });
      expect(soporte(persona.id, {}, ana()).ok).toBe(true);
      expect(codigoDe(soporte(ajena.id, {}, ana()))).toBe('no_existe');
      expect(codigoDe(contrato(ajena.id, {}, ana()))).toBe('no_existe');
      expect(codigoDe(pedir('soportes.eliminar', { personaId: persona.id, id: deOtro.id }))).toBe('no_existe');
      expect(codigoDe(pedir('soportes.verificar', { personaId: ajena.id, id: deOtro.id, verificado: true }))).toBe('no_existe');
      expect(guardados()).toHaveLength(3);
    });
    describe('lista de chequeo', () => {
      it('guarda una constancia con los requisitos de su cargo, la más reciente primero', () => {
        const { persona, cargo } = conPersona();
        chequeo(persona.id, undefined, { fecha: dia(-10) });
        const { chequeos } = chequeo(persona.id, ({ id }) => ({ id, valor: 'cumple', nombre: 'Inventado', obligatorio: false }), { observaciones: 'Todo en orden' }).datos;
        expect(chequeos.map((c: { fecha: string }) => c.fecha)).toEqual([dia(0), dia(-10)]);
        expect(chequeos[0]).toMatchObject({ cumple: true, cargo: cargo.nombre, observaciones: 'Todo en orden', hechoPor: DUENO });
        expect(chequeos[0].puntos).toHaveLength(11);
        expect(JSON.stringify(chequeos[0])).not.toContain('Inventado');
      });
      it('no cumple si falta un obligatorio, pero sí si no aplica y se explica', () => {
        const { persona } = conPersona();
        const conRut = (valor: string, observacion = '') => (p: Exigido) => ({ id: p.id, valor: p.nombre === 'RUT' ? valor : 'cumple', observacion });
        expect(chequeo(persona.id, conRut('no_cumple')).datos.chequeos[0].cumple).toBe(false);
        expect(codigoDe(chequeo(persona.id, conRut('no_aplica')))).toBe('datos_invalidos');
        expect(chequeo(persona.id, conRut('no_aplica', 'Extranjero sin RUT')).datos.chequeos[0].cumple).toBe(true);
      });
      it('rechaza una fecha futura o un punto sin revisar', () => {
        const { persona } = conPersona();
        expect(codigoDe(chequeo(persona.id, undefined, { fecha: dia(1) }))).toBe('datos_invalidos');
        expect(codigoDe(chequeo(persona.id, undefined, { fecha: '' }))).toBe('datos_invalidos');
        expect(codigoDe(chequeo(persona.id, ({ id }) => ({ id, valor: 'quizás' })))).toBe('datos_invalidos');
        expect(codigoDe(chequeo(persona.id, undefined, { puntos: [] }))).toBe('datos_invalidos');
      });
      it('solo un administrador borra la constancia, y nadie alcanza la de otro equipo', () => {
        const { persona, cargo, norte, sur } = conPersona();
        const ajena = guardar(ficha(cargo.id, sur.id)).datos;
        autorizar('editar', [norte.id]);
        const { id } = chequeo(persona.id, undefined, {}, ana()).datos.chequeos[0];
        expect(codigoDe(chequeo(ajena.id, undefined, {}, ana()))).toBe('no_existe');
        expect(codigoDe(servidor.pedir('chequeos.eliminar', { personaId: persona.id, id }, ana()))).toBe('sin_permiso');
        expect(servidor.pedir('chequeos.eliminar', { personaId: persona.id, id }, admin()).datos.chequeos).toEqual([]);
      });
    });

    describe('vacaciones', () => {
      const calcular = (inicia: string, dias: number, sabados = false) => servidor.pedir('vacaciones.calcular', { tipo: 'Disfrute', inicia, dias, sabados }, admin()).datos;
      const laboral = (personaId: string, desde: number, cambios = {}) => contrato(personaId, { tipo: 'Término indefinido', inicia: dia(desde), termina: '', ...cambios }).datos;

      it.each([
        // Dos semanas con el festivo de Navidad y el de Año Nuevo.
        ['fin de año', '2026-12-21', 10, false, '2027-01-05', '2027-01-06'],
        ['los 15 días con Semana Santa y San José de 2027', '2027-03-15', 15, false, '2027-04-07', '2027-04-08'],
        // El 5 y el 12 de julio de 2027 son festivos; el segundo, por la Ley 2578 de 2026.
        ['el festivo nuevo de julio', '2027-07-02', 6, false, '2027-07-13', '2027-07-14'],
        ['el 9 de julio antes de la ley', '2025-07-11', 2, false, '2025-07-14', '2025-07-15'],
        ['quien trabaja los sábados', '2027-02-01', 6, true, '2027-02-06', '2027-02-08'],
        ['quien no trabaja los sábados', '2027-02-01', 6, false, '2027-02-08', '2027-02-09'],
        ['desde un domingo', '2027-02-07', 1, false, '2027-02-08', '2027-02-09'],
      ])('cuenta los días hábiles: %s', (_caso, inicia, dias, sabados, termina, regresa) => {
        expect(calcular(inicia, dias, sabados)).toMatchObject({ termina, regresa });
      });
      it('los 19 festivos de 2027 son los publicados', () => {
        const festivos = ['01-01', '01-11', '03-22', '03-25', '03-26', '05-01', '05-10', '05-31', '06-07', '07-05', '07-12', '07-20', '08-07', '08-16', '10-18', '11-01', '11-15', '12-08', '12-25'];
        for (let fecha = Date.UTC(2027, 0, 1); fecha < Date.UTC(2028, 0, 1); fecha += 86400000) {
          const texto = new Date(fecha).toISOString().slice(0, 10);
          const habil = calcular(texto, 1, true).termina === texto;
          expect([texto, habil]).toEqual([texto, new Date(fecha).getUTCDay() !== 0 && !festivos.includes(texto.slice(5))]);
        }
      });
      it.each([['Prestación de servicios', 60], ['Contrato de aprendizaje', 60]])('%s no genera vacaciones', (tipo, termina) => {
        const { persona } = conPersona();
        expect(contrato(persona.id, { tipo, termina: dia(termina) }).datos.vacaciones).toMatchObject({ aplica: false, causados: 0 });
        expect(codigoDe(vacaciones(persona.id))).toBe('datos_invalidos');
      });
      it('causa 15 días por año y descuenta los tomados', () => {
        const { persona } = conPersona();
        const { vacaciones: antes } = laboral(persona.id, -364);
        expect(antes.causados).toBeGreaterThan(14.8);
        expect(antes.causados).toBeLessThan(15.2);
        const { vacaciones: despues } = vacaciones(persona.id).datos;
        expect(despues).toMatchObject({ tomados: 5, proximas: dia(5) });
        expect(despues.saldo).toBeCloseTo(antes.causados - 5);
        expect(servidor.pedir('vacaciones.eliminar', { personaId: persona.id, id: despues.historial[0].id }, admin()).datos.vacaciones.saldo).toBe(antes.causados);
      });
      it('un contrato renovado sin pausa sigue la cuenta; con pausa empieza de nuevo', () => {
        const { persona, cargo, norte } = conPersona();
        contrato(persona.id, { tipo: 'Término fijo', inicia: dia(-300), termina: dia(-101) });
        expect(laboral(persona.id, -100).vacaciones.desde).toBe(dia(-300));
        const otra = guardar(ficha(cargo.id, norte.id)).datos;
        contrato(otra.id, { tipo: 'Término fijo', inicia: dia(-300), termina: dia(-150) });
        expect(laboral(otra.id, -100).vacaciones.desde).toBe(dia(-100));
        const deServicios = guardar(ficha(cargo.id, norte.id)).datos;
        contrato(deServicios.id, { inicia: dia(-300), termina: dia(-101) });
        expect(laboral(deServicios.id, -100).vacaciones.desde).toBe(dia(-100));
      });
      it('en dinero solo paga hasta la mitad', () => {
        const { persona } = conPersona();
        laboral(persona.id, -370);
        const enDinero = (dias: number) => vacaciones(persona.id, { tipo: 'Compensadas en dinero', inicia: dia(0), dias });
        expect(codigoDe(enDinero(8))).toBe('datos_invalidos');
        expect(enDinero(7.5).datos.vacaciones.historial[0]).toMatchObject({ dias: 7.5, termina: '', regresa: '' });
        expect(codigoDe(enDinero(1))).toBe('datos_invalidos');
      });
      it('rechaza cruces, fechas antes del ingreso y días inválidos', () => {
        const { persona } = conPersona();
        laboral(persona.id, -300);
        expect(vacaciones(persona.id).ok).toBe(true);
        for (const cambios of [{}, { inicia: dia(-301) }, { inicia: '' }, { dias: 0 }, { dias: 2.5 }, { dias: 91 }, { dias: 'x' }, { tipo: 'Otro' }]) {
          expect(codigoDe(vacaciones(persona.id, cambios))).toBe('datos_invalidos');
        }
      });
      it('avisa de quien acumula un periodo, urgente si son dos, y de quien está por salir', () => {
        const { persona, cargo, norte } = conPersona();
        const otra = guardar(ficha(cargo.id, norte.id)).datos;
        laboral(persona.id, -400); laboral(otra.id, -800);
        vacaciones(persona.id, { inicia: dia(3), dias: 1 });
        const deVacaciones = servidor.pedir('personal.avisos', {}, admin()).datos.avisos.filter((a: { tipo: string }) => a.tipo === 'vacaciones');
        expect(deVacaciones.map((a: { personaId: string; urgente: boolean }) => [a.personaId === otra.id, a.urgente]).sort()).toEqual([[false, false], [false, false], [true, true]]);
        expect(servidor.pedir('personal.resumen', {}, admin()).datos.vacaciones.map((v: { id: string }) => v.id)).toEqual([otra.id, persona.id]);
      });
    });

    describe('pendientes', () => {
      const avisos = (token = admin()) => servidor.pedir('personal.avisos', {}, token).datos.avisos;
      const resumen = (token = admin()) => servidor.pedir('personal.resumen', {}, token).datos;
      const alDia = (personaId: string) => {
        contrato(personaId, { tipo: 'Término indefinido', termina: '' });
        const { personas } = servidor.pedir('personal.ver', {}, admin()).datos;
        const { requisitos } = personas.find((p: { id: string }) => p.id === personaId).cumplimiento;
        requisitos.forEach((r: { id: string }) => soporte(personaId, { requisitoId: r.id, expedido: dia(0) }));
        chequeo(personaId);
      };

      it('avisa de cada cosa por resolver, y de nada cuando todo está al día', () => {
        const { persona } = conPersona();
        expect(avisos().map((a: { tipo: string }) => a.tipo).sort()).toEqual(['chequeo', 'contrato', 'requisito']);
        alDia(persona.id);
        expect(avisos()).toEqual([]);
        expect(resumen()).toMatchObject({ activas: 1, completas: 1, cumplimiento: 100, contratos: { vigente: 1 }, pendientes: [] });
      });
      it('el aviso cambia de id al vencer, para volver a mostrarse', () => {
        const { persona } = conPersona();
        alDia(persona.id);
        const { id } = soporte(persona.id, { vence: dia(10) }).datos.soportes.find((s: { nombre: string }) => s.nombre === 'Curso de archivo');
        const [porVencer] = avisos();
        expect(porVencer).toMatchObject({ tipo: 'soporte', urgente: false, fecha: dia(-20), personaId: persona.id });
        soporte(persona.id, { id, archivo: undefined, vence: dia(-1) });
        const [vencido] = avisos();
        expect(vencido.id).not.toBe(porVencer.id);
        expect(resumen()).toMatchObject({ soportesVencidos: 1, soportesPorVencer: 0 });
      });
      it('un requisito vencido que ya se renovó, o que su cargo ya no pide, no avisa', () => {
        const { persona } = conPersona();
        alDia(persona.id);
        const fiscales = requisito('Antecedentes fiscales');
        soporte(persona.id, { requisitoId: fiscales.id, expedido: dia(-200) });
        expect(avisos()).toEqual([]);
        servidor.pedir('requisitos.guardar', { ...fiscales, meses: 0, activo: false }, admin());
        expect(avisos()).toEqual([]);
      });
      it('una persona inactiva no genera pendientes', () => {
        const { persona } = conPersona();
        guardar({ ...persona, estado: 'Inactivo' });
        expect(avisos()).toEqual([]);
        expect(resumen()).toMatchObject({ activas: 0, inactivas: 1, cumplimiento: 0 });
      });
      it('el dashboard y los avisos se limitan a los equipos de cada quien', () => {
        const { persona, cargo, norte, sur } = conPersona();
        guardar(ficha(cargo.id, sur.id));
        autorizar('ver', [norte.id]);
        expect(new Set(avisos(ana()).map((a: { personaId: string }) => a.personaId))).toEqual(new Set([persona.id]));
        expect(codigoDe(servidor.pedir('personal.resumen', {}, ana()))).toBe('sin_permiso');
        autorizar('ver', [norte.id], { anterior: 'ana@gmail.com', permisos: { 'resumen-personal': 'ver' } });
        expect(resumen(ana())).toMatchObject({ activas: 1, jefes: [{ nombre: 'Luis Vega' }] });
        expect(codigoDe(servidor.pedir('personal.ver', {}, ana()))).toBe('sin_permiso');
      });
      it('el correo llega a cada quien con lo de sus equipos, y se puede apagar', () => {
        const { cargo, norte, sur } = conPersona();
        guardar(ficha(cargo.id, sur.id, { nombres: 'Rita <b>', apellidos: 'Sol' }));
        autorizar('ver', [norte.id]);
        servidor.enviarResumenPersonal();
        const [duena, deAna] = servidor.correos;
        expect([duena.to, deAna.to]).toEqual([DUENO, 'ana@gmail.com']);
        expect(duena.subject).toBe('Talento Humano: 6 pendientes, 4 urgentes');
        expect(duena.htmlBody).toContain('Rita &#60;b&#62; Sol');
        expect(duena.body).toContain('Rita');
        expect(deAna.body).not.toContain('Rita');
        servidor.pedir('configuracion.guardar', { ...valida, correoPersonal: false }, admin());
        servidor.enviarResumenPersonal();
        expect(servidor.correos).toHaveLength(2);
      });
      it('sin pendientes, sin permiso o sin cupo no se envía correo', () => {
        const { persona } = conPersona();
        servidor.estado.cupoDeCorreos = 0;
        servidor.enviarResumenPersonal();
        servidor.estado.cupoDeCorreos = 100;
        alDia(persona.id);
        servidor.enviarResumenPersonal();
        expect(servidor.correos).toEqual([]);
      });
    });
    it('si alguien borra la carpeta del Drive, se crea otra', () => {
      const { persona } = conPersona();
      servidor.drive.get('drive-1')!.trashed = true;
      soporte(persona.id);
      expect(guardados()[0].parents).toEqual(['drive-2']);
    });
  });
  it('una web anterior no cambia los equipos al editar al usuario', () => {
    const { norte } = preparar();
    autorizar('ver', [norte.id]);
    expect(autorizar('ver', undefined, { anterior: 'ana@gmail.com', nombre: 'Ana María Gil' }).datos).toMatchObject({ nombre: 'Ana María Gil', equipos: [norte.id] });
  });
  it('un segundo administrador tiene las mismas facultades', () => {
    const { cargo, sur } = preparar();
    autorizar('ver', [], { total: true });
    expect(guardar(ficha(cargo.id, sur.id), ana()).ok).toBe(true);
    expect(nombres(ana())).toHaveLength(1);
    expect(servidor.pedir('administradores.guardar', { nombre: 'Leo Paz', correo: 'leo@gmail.com', total: false, permisos: { personal: 'ver' }, equipos: 'todos' }, ana()).datos.equipos).toBe('todos');
  });
});
