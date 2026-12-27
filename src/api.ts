export type ModoRegistro = 'abierto' | 'mesa';

export interface Configuracion {
  nombre: string;
  /** Frase corta bajo el nombre. Vacía: no se muestra. */
  lema: string;
  correoDatos: string;
  logo: string;
  colorPrincipal: string;
  colorBotones: string;
  textoAutorizacion: string;
  /** Lo que acepta cada persona que un líder agrega a su listado. */
  textoListados: string;
  autorizacionVersion: number;
  /** Mensaje final del registro con el correo para solicitudes de datos. */
  mostrarContacto: boolean;
  /** Apagadas aquí, ningún evento las pide ni las ofrece. */
  usarUbicacion: boolean;
  usarFoto: boolean;
  /** Separados por comas, sin los fijos «Un líder» y «Otro». */
  mediosConvocatoria: string;
  /** Si desde el panel se corrigen datos de asistentes y de las listas de los líderes. */
  editarAsistentes: boolean;
  editarPersonas: boolean;
  modoRegistro: ModoRegistro;
  /** 0 es sin límite. */
  maximoPorCelular: number;
}

/** Incluye lo que solo puede ver un administrador. */
export interface ConfiguracionCompleta extends Configuracion {
  correosMesa: string;
  sectores: string;
  /** Correo semanal con los pendientes de Talento Humano. */
  correoPersonal: boolean;
}

export interface EventoPublico {
  codigo: string;
  nombre: string;
  /** Ausente en las copias guardadas por una versión anterior. */
  emoji?: string;
  lugar: string;
  direccion: string;
  inicia: string;
  termina: string;
  estado: EstadoEvento;
  pideCodigo: boolean;
  pideUbicacion: boolean;
  pideFoto: boolean;
  /** Opciones de cómo se enteró; vacío o ausente si el evento no lo pregunta. */
  medios?: string[];
  modo: ModoRegistro;
  maximoPorCelular: number;
}

export type EstadoEvento = 'programado' | 'abierto' | 'cerrado';

export interface DatosEvento {
  id?: string;
  nombre: string;
  /** Vacío: se muestra un calendario. */
  emoji: string;
  tipo: string;
  lugar: string;
  direccion: string;
  inicia: string;
  termina: string;
  /** Sin punto cuando el evento no pide ubicación. */
  latitud: number | null;
  longitud: number | null;
  radioM: number;
  codigoDictado: string;
  responsable: string;
  /** Vacío: usa la regla de Configuración. */
  modoRegistro: ModoRegistro | '';
  pideUbicacion: boolean;
  pideFoto: boolean;
  /** Pregunta cómo se enteró de la convocatoria. */
  pideMedio: boolean;
}

export interface Evento extends DatosEvento {
  id: string;
  codigo: string;
  estado: EstadoEvento;
  asistentes: number;
}

export interface Persona {
  nombre: string;
  documento: string;
  celular: string;
  correo: string;
  sexo: string;
  direccion: string;
  mayorDeEdad: boolean;
  autoriza: boolean;
  autorizacionVersion: number;
}

export interface RespuestaMedio {
  medio: string;
  /** Nombre del líder, o cuál es el otro medio. */
  medioDetalle: string;
}

/** Respuestas de un evento sobre cómo se enteraron. */
export interface ConvocatoriaDeEvento {
  id: string;
  nombre: string;
  emoji: string;
  inicia: string;
  asistentes: number;
  medios: Record<string, number>;
  /** Uno por cada persona que llegó por un líder. */
  lideres: { nombre: string; registrado: boolean }[];
  otros: string[];
}

export interface Registro extends Persona, Partial<RespuestaMedio> {
  id: string;
  codigo: string;
  codigoDictado: string;
  /** Faltan si el evento no pide ubicación. */
  latitud?: number;
  longitud?: number;
  precision?: number;
  /** Imagen JPEG en base64, si el evento la pide. */
  foto?: string;
  capturadoEn: string;
  equipoId: string;
}

export interface Asistente extends RespuestaMedio {
  id: string;
  nombre: string;
  documento: string;
  celular: string;
  correo: string;
  sexo: string;
  direccion: string;
  distanciaM: number | null;
  ubicacion: 'en_sitio' | 'manual' | 'sin_pedir';
  hora: string;
  sinConexion: boolean;
  equipoId: string;
  registradoPor: string;
  conFoto: boolean;
  /** Quién corrigió sus datos por última vez; vacío si nadie. */
  actualizadoPor: string;
  actualizadoEn: string;
}

export interface Panel {
  eventos: EventoPanel[];
  proximos: { id: string; nombre: string; emoji: string; lugar: string; inicia: string }[];
  asistencias: number;
  personas: number;
  recurrentes: number;
  frecuentes: { nombre: string; eventos: number }[];
  sexos: Record<string, number>;
  /** Asistencias por hora (0 a 23) y por día de la semana (0 es domingo). */
  horas: Record<string, number>;
  dias: Record<string, number>;
  conCelular: number;
  conCorreo: number;
  manuales: number;
  enMesa: number;
  sinConexion: number;
  /** El periodo anterior de igual duración; null si se ve toda la historia. */
  anterior: { eventos: number; asistencias: number; personas: number } | null;
}

export interface EventoPanel {
  id: string;
  nombre: string;
  emoji: string;
  tipo: string;
  responsable: string;
  inicia: string;
  estado: EstadoEvento;
  asistentes: number;
  /** Personas para las que este fue su primer evento. */
  nuevos: number;
}

export interface Recibo {
  numero: number;
  hora: string;
  /** Registros que le quedan a este celular; null si no hay límite. */
  restantes: number | null;
}

export interface Territorio {
  departamento: string;
  ciudad: string;
  zonaTipo: string;
  zonaNombre: string;
}

export interface DatosLider extends Territorio {
  nombre: string;
  documento: string;
  celular: string;
  sector: string;
}

export interface Lider extends DatosLider {
  id: string;
  correo: string;
  activo: boolean;
  /** Ya tiene todos sus datos y puede agregar personas. */
  completo: boolean;
  personas: number;
  listas: number;
}

export interface PerfilLider extends Omit<Lider, 'personas' | 'listas'> {
  /** Vacío: el líder escribe su sector. */
  sectores: string[];
}

/** Un grupo de personas de un líder: un barrio, una vereda… */
export interface Lista extends Territorio {
  id: string;
  liderId: string;
  nombre: string;
  personas: number;
  /** El del QR para registrarse. Nunca cambia. */
  codigo: string;
  /** Hasta cuándo recibe registros el QR. Vacío: está cerrado. */
  cierra: string;
}

/** Lo que ve quien escanea el QR de una lista. */
export interface ListaPublica extends Territorio {
  codigo: string;
  nombre: string;
  lider: string;
  cierra: string;
  abierta: boolean;
}

/** Sin nombre, el servidor usa el del lugar. */
export type DatosLista = Territorio & { id?: string; liderId: string; nombre: string; cierra: string };

/** Lo que ve un líder de lo suyo, o un administrador de todos. */
export interface Listados {
  lideres: { id: string; nombre: string }[];
  listas: Lista[];
  personas: Integrante[];
}

/** Una persona de la lista de un líder. */
export interface Integrante extends Omit<Persona, 'mayorDeEdad' | 'autoriza' | 'autorizacionVersion'>, Territorio {
  id: string;
  liderId: string;
  /** Vacío solo si se guardó antes de que hubiera listas. */
  listaId: string;
  lider: string;
  sector: string;
  creadoEn: string;
  /** Se registró con el QR de la lista. */
  porQr: boolean;
  /** Otros líderes que tienen a esta persona, por su documento. */
  tambienEn: string[];
}

/** Una persona que está en las listas de más de un líder. */
export interface Repetida {
  documento: string;
  nombre: string;
  /** Lo que sigue a `lider` falta cuando un líder mira lo de otro. */
  apariciones: { liderId: string; lider: string; lista?: string; nombre?: string; celular?: string; creadoEn?: string }[];
}

export interface Aviso {
  id: string;
  tipo: 'repetida' | 'nueva' | Pendiente['tipo'];
  titulo: string;
  mensaje: string;
  /** Con hora, o solo AAAA-MM-DD en los de Talento Humano. */
  fecha: string;
  urgente?: boolean;
  /** Persona del personal a la que se refiere. */
  personaId?: string;
}

export interface Avisos {
  /** Puede ser mayor que los avisos enviados, que son los más recientes. */
  total: number;
  avisos: Aviso[];
}

export type DatosIntegrante = Persona & Territorio & { id?: string; listaId: string };

export interface ResumenLideres {
  lideres: { id: string; nombre: string; sector: string; ciudad: string; activo: boolean; completo: boolean; personas: number }[];
  listas: { id: string; nombre: string; lider: string; ciudad: string; personas: number }[];
  /** Filas en los listados; una persona repetida cuenta una vez por líder. */
  registros: number;
  personas: number;
  repetidas: number;
  asistieron: number;
  altas: { dia: string; personas: number }[];
  sectores: Record<string, number>;
  departamentos: Record<string, number>;
  ciudades: Record<string, number>;
  zonas: Record<string, number>;
  sexos: Record<string, number>;
  conCelular: number;
  conCorreo: number;
  sinContacto: number;
}

/** Qué personal de Talento Humano alcanza un usuario: todo, o el de los jefes con esos id. */
export type Equipos = 'todos' | string[];

export interface Requisito {
  id: string;
  nombre: string;
  seccion: string;
  detalle: string;
  /** Se exige a todo el personal, sin importar el cargo. */
  todos: boolean;
  /** Vigencia del soporte. 0: no vence. */
  meses: number;
  activo: boolean;
}

export type Exigencia = 'obligatorio' | 'opcional';

export interface Cargo {
  id: string;
  nombre: string;
  detalle: string;
  /** Por id de requisito, además de los que se exigen a todos. */
  requisitos: Record<string, Exigencia>;
  activo: boolean;
  personas: number;
}

export interface Jefe {
  id: string;
  nombre: string;
  dependencia: string;
  activo: boolean;
  personas: number;
}

export interface CatalogoCargos {
  secciones: string[];
  requisitos: Requisito[];
  cargos: Cargo[];
  jefes: Jefe[];
}

/** Sin `id`, crea uno nuevo. */
export type Editable<T> = Omit<T, 'id' | 'personas'> & { id?: string };

/** Datos de la hoja de vida de una persona vinculada. Las fechas son AAAA-MM-DD o vacías. */
export interface DatosTrabajador extends Territorio {
  tipoDocumento: string;
  documento: string;
  nombres: string;
  apellidos: string;
  nacimiento: string;
  sexo: string;
  celular: string;
  correo: string;
  direccion: string;
  cargoId: string;
  jefeId: string;
  ingreso: string;
  estado: string;
  nivelEducativo: string;
  profesion: string;
  institucion: string;
  eps: string;
  arl: string;
  pension: string;
  cesantias: string;
  emergenciaNombre: string;
  emergenciaCelular: string;
  notas: string;
}

export type EstadoSoporte = 'vigente' | 'por_vencer' | 'vencido';
export type EstadoContrato = EstadoSoporte | 'por_iniciar';

/** Las fechas son AAAA-MM-DD. Sin `termina`, no tiene fin definido. */
export interface DatosContrato {
  tipo: string;
  numero: string;
  inicia: string;
  termina: string;
  /** Horas a la semana. 0: sin definir. */
  horas: number;
  notas: string;
}

export interface Contrato extends DatosContrato {
  id: string;
  /** El que tenía la persona cuando se creó. */
  cargo: string;
  estado: EstadoContrato;
  conArchivo: boolean;
}

/** Con `requisitoId`, el nombre y la sección son los del requisito. */
export interface DatosSoporte {
  requisitoId: string;
  nombre: string;
  seccion: string;
  entidad: string;
  expedido: string;
  /** Vacío: no vence, o se calcula con la vigencia del requisito. */
  vence: string;
  /** Intensidad horaria. 0: no aplica. */
  horas: number;
  notas: string;
}

export interface Soporte extends DatosSoporte {
  id: string;
  estado: EstadoSoporte;
  /** Hay otro más reciente del mismo requisito. */
  reemplazado: boolean;
  /** Quién lo comparó con el original; vacío si nadie. */
  verificadoPor: string;
  verificadoEn: string;
}

/** `contenido` va en base64. */
export interface Archivo {
  tipo: string;
  contenido: string;
}

export interface RequisitoExigido {
  id: string;
  nombre: string;
  seccion: string;
  meses: number;
  obligatorio: boolean;
  estado: EstadoSoporte | 'faltante';
  soporteId: string;
}

/** Solo los obligatorios cuentan para el porcentaje. */
export interface Cumplimiento {
  requisitos: RequisitoExigido[];
  obligatorios: number;
  cumplidos: number;
  porcentaje: number;
}

export type ValorDeChequeo = 'cumple' | 'no_cumple' | 'no_aplica';

/** La respuesta a un requisito, por su id. */
export interface PuntoRevisado {
  id: string;
  valor: ValorDeChequeo;
  /** Obligatoria si no aplica. */
  observacion: string;
}

/** Conserva los requisitos y el cargo como eran el día de la revisión. */
export interface Chequeo {
  id: string;
  fecha: string;
  /** Falso si falla algún requisito obligatorio. */
  cumple: boolean;
  cargo: string;
  puntos: { nombre: string; seccion: string; obligatorio: boolean; valor: ValorDeChequeo; observacion: string }[];
  observaciones: string;
  hechoPor: string;
}

export interface DatosVacaciones {
  tipo: string;
  inicia: string;
  /** Hábiles. */
  dias: number;
  /** Si trabaja los sábados, cuentan como hábiles. */
  sabados: boolean;
  notas: string;
}

export interface SaldoVacaciones {
  /** Falso si no tiene un contrato laboral en curso. */
  aplica: boolean;
  /** Desde cuándo trabaja sin interrupción. */
  desde: string;
  causados: number;
  tomados: number;
  /** Negativo si tomó días por anticipado. */
  saldo: number;
  /** Cuándo sale la próxima vez, o vacío. */
  proximas: string;
  /** `termina` y `regresa` van vacíos si se pagaron en dinero. */
  historial: { id: string; tipo: string; inicia: string; termina: string; regresa: string; dias: number; notas: string; creadoPor: string }[];
}

export interface Trabajador extends DatosTrabajador {
  id: string;
  /** El que está en curso, o el que explica por qué no hay uno. */
  contrato: { id: string; estado: EstadoContrato | 'sin_contrato'; tipo: string; termina: string };
  cumplimiento: Cumplimiento;
  contratos: Contrato[];
  soportes: Soporte[];
  /** De la más reciente a la más antigua. */
  chequeos: Chequeo[];
  vacaciones: SaldoVacaciones;
  actualizadoPor: string;
  actualizadoEn: string;
}

export interface Personal {
  niveles: string[];
  secciones: string[];
  tiposContrato: { grupo: string; nombre: string; exigeFin: boolean }[];
  /** Primero el disfrute y después el pago en dinero. */
  tiposVacaciones: string[];
  /** Peso máximo de cada archivo. */
  megasMaximas: number;
  requisitos: Requisito[];
  cargos: Cargo[];
  /** Solo los que alcanza quien consulta. */
  jefes: Jefe[];
  personas: Trabajador[];
}

/** Algo por resolver de una persona del personal. */
export interface Pendiente {
  id: string;
  tipo: 'contrato' | 'soporte' | 'requisito' | 'chequeo' | 'vacaciones';
  texto: string;
  urgente: boolean;
  /** AAAA-MM-DD, o vacío si no tiene fecha. */
  vence: string;
  personaId: string;
  persona: string;
  jefeId: string;
}

export interface GrupoPersonal {
  id: string;
  nombre: string;
  personas: number;
  /** Porcentaje promedio. */
  cumplimiento: number;
}

/** Solo cuenta a las personas activas que alcanza quien consulta. */
export interface ResumenPersonal {
  activas: number;
  inactivas: number;
  /** Con todos los requisitos obligatorios al día. */
  completas: number;
  cumplimiento: number;
  contratos: Partial<Record<EstadoContrato | 'sin_contrato', number>>;
  tipos: Record<string, number>;
  soportesPorVencer: number;
  soportesVencidos: number;
  requisitosFaltantes: number;
  /** Sin lista de chequeo en el último año. */
  sinChequeo: number;
  /** Quienes tienen contrato laboral, primero el que más días acumula. */
  vacaciones: { id: string; nombre: string; saldo: number; proximas: string }[];
  cargos: GrupoPersonal[];
  jefes: GrupoPersonal[];
  /** Primero lo urgente. */
  pendientes: Pendiente[];
}

export type Anexo = 'contratos' | 'soportes';

/** Sin `id`, crea uno nuevo. Al corregirlo sin `archivo`, conserva el que tenía. */
export interface DePersona {
  personaId: string;
  id?: string;
  archivo?: Archivo;
}

export type Nivel = 'ver' | 'editar';

/** Nivel por módulo; los que no aparecen son sin acceso. */
export type Permisos = Record<string, Nivel>;

export interface Modulo {
  clave: string;
  nombre: string;
  detalle: string;
  /** No tiene nada que editar. */
  soloVer: boolean;
}

export interface CuentaUsuario {
  correo: string;
  nombre: string;
  activo: boolean;
  /** Dueño de la hoja de datos: su acceso no se puede quitar. */
  propietario: boolean;
  /** Administrador: entra a todos los módulos, también a los nuevos. */
  total: boolean;
  permisos: Permisos;
  equipos: Equipos;
  /** La misma cuenta también es líder. */
  lider: boolean;
}

export type DatosUsuario = Omit<CuentaUsuario, 'propietario'> & { anterior?: string };

export interface Identificado {
  correo: string;
  nombre: string;
}

/** Quien entró al panel. */
export interface Administrador extends Identificado {
  total: boolean;
  permisos: Permisos;
  /** Sus datos de líder, si también lo es. */
  lider: PerfilLider | null;
}

export class ErrorApi extends Error {
  constructor(public codigo: string, mensaje: string) {
    super(mensaje);
  }
}

const URL_API: string = import.meta.env.VITE_API_URL ?? '';

/** Dirección de esta web, sin la ruta ni los parámetros. */
export const SITIO = typeof window === 'undefined' ? '' : `${window.location.origin}${window.location.pathname}`;

async function pedir<T>(accion: string, datos: unknown = {}, token?: string): Promise<T> {
  if (!URL_API) throw new ErrorApi('sin_conectar', 'Falta conectar el servidor de Google.');
  let respuesta;
  try {
    // Un cuerpo de texto evita la consulta previa CORS, que Apps Script no responde.
    const r = await fetch(URL_API, { method: 'POST', body: JSON.stringify({ accion, datos, token }) });
    respuesta = await r.json();
  } catch {
    throw new ErrorApi('sin_red', 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.');
  }
  if (!respuesta.ok) throw new ErrorApi(respuesta.error.codigo, respuesta.error.mensaje);
  return respuesta.datos;
}

export const api = {
  verConfiguracion: () => pedir<Configuracion>('configuracion.ver'),
  verEvento: (codigo: string) => pedir<EventoPublico>('evento.ver', { codigo }),
  registrar: (registro: Registro, token?: string) => pedir<Recibo>('asistencia.registrar', registro, token),
  verLista: (codigo: string) => pedir<ListaPublica>('lista.ver', { codigo }),
  registrarEnLista: (datos: Persona & Territorio & { id: string; codigo: string }) => pedir<{ hora: string }>('lista.registrar', datos),
  verMesa: (token: string) => pedir<Identificado>('mesa.ver', {}, token),
  verSesion: (token: string) => pedir<Administrador>('sesion.ver', {}, token),
  listarModulos: (token: string) => pedir<Modulo[]>('usuarios.modulos', {}, token),
  listarUsuarios: (token: string) => pedir<CuentaUsuario[]>('administradores.listar', {}, token),
  guardarUsuario: (datos: DatosUsuario, token: string) =>
    pedir<CuentaUsuario>('administradores.guardar', datos, token),
  eliminarUsuario: (correo: string, token: string) => pedir<{ correo: string }>('administradores.eliminar', { correo }, token),
  // El correo sale del Gmail dueño de la hoja; `sitio` es la dirección de esta web.
  invitarUsuario: (correo: string, token: string) => pedir<{ correo: string }>('administradores.invitar', { correo, sitio: SITIO }, token),
  invitarLider: (id: string, token: string) => pedir<{ correo: string }>('lideres.invitar', { id, sitio: SITIO }, token),
  verPanel: (desde: string, token: string) => pedir<Panel>('panel.ver', { desde }, token),
  verConvocatoria: (token: string) => pedir<ConvocatoriaDeEvento[]>('convocatoria.ver', {}, token),
  listarEventos: (token: string) => pedir<Evento[]>('eventos.listar', {}, token),
  guardarEvento: (datos: DatosEvento, token: string) => pedir<Evento>('eventos.guardar', datos, token),
  cerrarEvento: (id: string, token: string) => pedir<Evento>('eventos.cerrar', { id }, token),
  listarAsistentes: (eventoId: string, token: string) => pedir<Asistente[]>('asistentes.listar', { eventoId }, token),
  agregarAsistente: (eventoId: string, datos: Persona & RespuestaMedio & { foto?: string }, token: string) =>
    pedir<{ numero: number }>('asistentes.agregar', { ...datos, eventoId }, token),
  editarAsistente: (datos: Persona & Partial<RespuestaMedio> & { id: string }, token: string) => pedir<Asistente>('asistentes.editar', datos, token),
  verFoto: (id: string, token: string) => pedir<{ foto: string }>('asistentes.foto', { id }, token),
  eliminarAsistente: (id: string, token: string) => pedir<{ id: string }>('asistentes.eliminar', { id }, token),
  listarLideres: (token: string) => pedir<Lider[]>('lideres.listar', {}, token),
  listarSectores: (token: string) => pedir<string[]>('lideres.sectores', {}, token),
  guardarLider: (datos: DatosLider & { id?: string; correo: string; activo: boolean }, token: string) => pedir<Lider>('lideres.guardar', datos, token),
  eliminarLider: (id: string, token: string) => pedir<{ id: string }>('lideres.eliminar', { id }, token),
  verLider: (token: string) => pedir<PerfilLider>('lider.ver', {}, token),
  guardarPerfil: (datos: DatosLider, token: string) => pedir<PerfilLider>('lider.perfil', datos, token),
  // `propio` usa las acciones del líder, que solo alcanzan sus listas.
  verResumenLideres: (propio: boolean, token: string) => pedir<ResumenLideres>(propio ? 'lider.panel' : 'lideres.panel', {}, token),
  verRepetidas: (propio: boolean, token: string) => pedir<Repetida[]>(propio ? 'lider.repetidas' : 'lideres.repetidas', {}, token),
  verAvisos: (propio: boolean, token: string) => pedir<Avisos>(propio ? 'lider.avisos' : 'avisos.ver', {}, token),
  verListados: (propio: boolean, token: string) => pedir<Listados>(propio ? 'lider.listados' : 'listados.ver', {}, token),
  guardarLista: (propio: boolean, datos: DatosLista, token: string) => pedir<Lista>(propio ? 'lider.guardarLista' : 'listas.guardar', datos, token),
  eliminarLista: (propio: boolean, id: string, token: string) => pedir<{ id: string }>(propio ? 'lider.eliminarLista' : 'listas.eliminar', { id }, token),
  guardarPersona: (propio: boolean, datos: DatosIntegrante, token: string) =>
    pedir<Integrante>(propio ? 'lider.guardarPersona' : 'personas.guardar', datos, token),
  eliminarPersona: (propio: boolean, id: string, token: string) =>
    pedir<{ id: string }>(propio ? 'lider.eliminarPersona' : 'personas.eliminar', { id }, token),
  verResumenPersonal: (token: string) => pedir<ResumenPersonal>('personal.resumen', {}, token),
  verAvisosPersonal: (token: string) => pedir<Avisos>('personal.avisos', {}, token),
  verPersonal: (token: string) => pedir<Personal>('personal.ver', {}, token),
  /** `autoriza` solo hace falta al crear. */
  guardarTrabajador: (datos: DatosTrabajador & { id?: string; autoriza?: boolean }, token: string) => pedir<Trabajador>('personal.guardar', datos, token),
  eliminarTrabajador: (id: string, token: string) => pedir<{ id: string }>('personal.eliminar', { id }, token),
  // Responden la hoja de vida completa, con su cumplimiento al día.
  guardarContrato: (datos: DatosContrato & DePersona, token: string) => pedir<Trabajador>('contratos.guardar', datos, token),
  guardarSoporte: (datos: DatosSoporte & DePersona, token: string) => pedir<Trabajador>('soportes.guardar', datos, token),
  verificarSoporte: (personaId: string, id: string, verificado: boolean, token: string) =>
    pedir<Trabajador>('soportes.verificar', { personaId, id, verificado }, token),
  eliminarAnexo: (tipo: Anexo | 'chequeos' | 'vacaciones', personaId: string, id: string, token: string) => pedir<Trabajador>(`${tipo}.eliminar`, { personaId, id }, token),
  verArchivo: (tipo: Anexo, personaId: string, id: string, token: string) => pedir<Archivo>(`${tipo}.archivo`, { personaId, id }, token),
  guardarChequeo: (datos: { personaId: string; fecha: string; puntos: PuntoRevisado[]; observaciones: string }, token: string) => pedir<Trabajador>('chequeos.guardar', datos, token),
  /** Responde cuándo termina y cuándo regresa, sin guardar nada. */
  calcularVacaciones: (datos: DatosVacaciones, token: string) => pedir<{ termina: string; regresa: string }>('vacaciones.calcular', datos, token),
  guardarVacaciones: (datos: DatosVacaciones & { personaId: string }, token: string) => pedir<Trabajador>('vacaciones.guardar', datos, token),
  verCargos: (token: string) => pedir<CatalogoCargos>('cargos.ver', {}, token),
  guardarCargo: (datos: Editable<Cargo>, token: string) => pedir<Cargo>('cargos.guardar', datos, token),
  eliminarCargo: (id: string, token: string) => pedir<{ id: string }>('cargos.eliminar', { id }, token),
  guardarRequisito: (datos: Editable<Requisito>, token: string) => pedir<Requisito>('requisitos.guardar', datos, token),
  eliminarRequisito: (id: string, token: string) => pedir<{ id: string }>('requisitos.eliminar', { id }, token),
  guardarJefe: (datos: Editable<Jefe>, token: string) => pedir<Jefe>('jefes.guardar', datos, token),
  eliminarJefe: (id: string, token: string) => pedir<{ id: string }>('jefes.eliminar', { id }, token),
  verConfiguracionCompleta: (token: string) => pedir<ConfiguracionCompleta>('configuracion.completa', {}, token),
  guardarConfiguracion: (datos: ConfiguracionCompleta, token: string) =>
    pedir<ConfiguracionCompleta>('configuracion.guardar', datos, token),
};
