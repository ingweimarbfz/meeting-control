import { beforeEach, describe, expect, it } from 'vitest';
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
  pedirFoto: false,
  pedirUbicacion: true,
  textoAutorizacion: 'Autorizo el registro.',
};

describe('instalar', () => {
  it('crea las pestañas y deja a quien instala como administrador', () => {
    expect([...servidor.hojas.keys()]).toEqual(['Eventos', 'Asistentes', 'Configuracion', 'Administradores']);
    expect(servidor.hojas.get('Administradores')!.filas[1]).toEqual([DUENO, '', 'si']);
  });
  it('se puede repetir sin duplicar ni borrar nada', () => {
    servidor.instalar();
    expect(servidor.hojas.get('Administradores')!.filas).toHaveLength(2);
    expect(servidor.estado.carpetas).toBe(1);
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
    ['color inválido', { colorPrincipal: 'red' }],
    ['logo que no es imagen', { logo: 'data:text/html;base64,AAAA' }],
    ['logo muy pesado', { logo: `data:image/png;base64,${'A'.repeat(45000)}` }],
  ])('rechaza %s', (_caso, cambio) => {
    expect(codigoDe(servidor.pedir('configuracion.guardar', { ...valida, ...cambio }, crearToken()))).toBe('datos_invalidos');
  });
});

describe('evento público', () => {
  it('muestra el evento por su código, sin datos internos', () => {
    servidor.hojas.get('Eventos')!.filas.push([
      'id1', 'AB12CD', 'Encuentro', 'Reunión general', 'Salón', 'Calle 5', '2026-12-26T16:00:00-05:00',
      '2026-12-26T18:00:00-05:00', 4.6, -74.1, 200, 'abierto', DUENO, '2026-12-20',
    ]);
    const { datos } = servidor.pedir('evento.ver', { codigo: ' ab12cd ' });
    expect(datos).toMatchObject({ codigo: 'AB12CD', abierto: true, latitud: 4.6, radioM: 200 });
    expect(JSON.stringify(datos)).not.toContain(DUENO);
  });
  it.each(['', 'NOEXISTE', undefined])('avisa cuando el código es %s', (codigo) => {
    expect(codigoDe(servidor.pedir('evento.ver', { codigo }))).toBe('evento_no_existe');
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
