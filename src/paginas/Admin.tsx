import { MdAdminPanelSettings, MdAnalytics, MdBadge, MdCampaign, MdContacts, MdDashboard, MdEvent, MdGroups, MdInsights, MdPerson, MdPlaylistAdd, MdSettings, MdWork, MdWorkspaces } from 'react-icons/md';
import { api, type Administrador, type Aviso, type Avisos, type Configuracion as DatosMarca } from '../api';
import { Asistentes } from './Asistentes';
import { Cargos } from './Cargos';
import { Configuracion } from './Configuracion';
import { Convocatoria } from './Convocatoria';
import { Dashboard } from './Dashboard';
import { Eventos } from './Eventos';
import { Lideres } from './Lideres';
import { Marco, type Menu } from './Marco';
import { PanelLideres } from './PanelLideres';
import { PanelPersonal } from './PanelPersonal';
import { PerfilDeLider } from './PerfilDeLider';
import { Personas } from './Personas';
import { TalentoHumano } from './TalentoHumano';
import { Usuarios } from './Usuarios';

// La clave de cada módulo es la misma de MODULOS, en apps-script/Permisos.js.
export const MODULOS = [
  ['General', [['dashboard', 'Dashboard', MdDashboard]]],
  ['Reuniones', [['eventos', 'Eventos', MdEvent], ['asistentes', 'Asistentes', MdGroups], ['convocatoria', 'Medios de convocatoria', MdCampaign]]],
  ['Líderes', [['resumen-lideres', 'Dashboard de líderes', MdInsights], ['lideres', 'Líderes', MdBadge], ['listados', 'Listados', MdContacts]]],
  ['Talento Humano', [['resumen-personal', 'Dashboard de personal', MdAnalytics], ['personal', 'Hojas de vida', MdWork], ['cargos', 'Cargos y requisitos', MdWorkspaces]]],
  ['Sistema', [['configuracion', 'Configuración', MdSettings]]],
] as const satisfies Menu;
const DE_LIDER = ['Mi equipo', [['mis-listas', 'Mis listas', MdPlaylistAdd], ['mi-resumen', 'Mi dashboard', MdInsights], ['mis-datos', 'Mis datos', MdPerson]]] as const;
const DE_USUARIOS = ['usuarios', 'Usuarios y permisos', MdAdminPanelSettings] as const;

function menuDe({ permisos, total, lider }: Administrador): Menu {
  const grupos: Menu[number][] = MODULOS.map(([grupo, enlaces]) =>
    [grupo, [...(grupo === 'Sistema' && total ? [DE_USUARIOS] : []), ...enlaces.filter(([clave]) => permisos[clave])]]);
  if (lider) grupos.splice(3, 0, DE_LIDER);
  return grupos.filter(([, enlaces]) => enlaces.length);
}

/** Los avisos de todos los líderes, o solo los de sus listas si no tiene ese módulo, y los de Talento Humano. */
function avisosDe({ permisos, lider }: Administrador) {
  const fuentes: ((token: string) => Promise<Avisos>)[] = [];
  const destinos: Partial<Record<Aviso['tipo'], string>> = {};
  if (permisos['resumen-lideres']) {
    fuentes.push((token) => api.verAvisos(false, token));
    Object.assign(destinos, { repetida: '#/admin/resumen-lideres/repetidas', nueva: permisos.listados ? '#/admin/listados' : '#/admin/resumen-lideres' });
  } else if (lider) {
    fuentes.push((token) => api.verAvisos(true, token));
    Object.assign(destinos, { repetida: '#/admin/mi-resumen/repetidas', nueva: '#/admin/mis-listas' });
  }
  if (permisos.personal || permisos['resumen-personal']) {
    fuentes.push(api.verAvisosPersonal);
    const pagina = permisos.personal ? '#/admin/personal' : '#/admin/resumen-personal';
    Object.assign(destinos, { contrato: pagina, soporte: pagina, requisito: pagina, chequeo: pagina, vacaciones: pagina });
  }
  return fuentes.length ? { consultar: async (token: string) => juntar(await Promise.all(fuentes.map((ver) => ver(token)))), destinos } : undefined;
}

const juntar = (partes: Avisos[]): Avisos => ({
  total: partes.reduce((suma, { total }) => suma + total, 0),
  avisos: partes.flatMap(({ avisos }) => avisos).sort((a, b) => b.fecha.localeCompare(a.fecha)),
});

interface Props {
  seccion?: string;
  id?: string;
  marca: DatosMarca;
  alCambiarMarca: (marca: DatosMarca) => void;
}

export function Admin({ seccion, id, marca, alCambiarMarca }: Props) {
  return (
    <Marco<Administrador>
      base="admin"
      rol={({ total }) => (total ? 'Administrador' : 'Usuario del panel')}
      titulo="Panel de administración"
      texto="Entra con la cuenta de Google autorizada para el panel."
      menu={menuDe}
      seccion={seccion}
      marca={marca}
      entrar={api.verSesion}
      avisos={avisosDe}
    >
      {(comun, usuario, actual, cambiar) => {
        const { lider, permisos } = usuario;
        if (['mis-listas', 'mi-resumen', 'mis-datos'].includes(actual) && lider) {
          if (!lider.completo || actual === 'mis-datos') return <PerfilDeLider acceso={comun} lider={lider} alGuardar={(nuevo) => cambiar({ ...usuario, lider: nuevo })} />;
          return actual === 'mi-resumen' ? <PanelLideres acceso={comun} propio /> : <Personas key="mias" acceso={comun} marca={marca} lider={lider} />;
        }
        if (actual === 'usuarios') {
          return <Usuarios acceso={comun} propio={usuario} alCambiarPropio={() => { api.verSesion(comun.token).then(cambiar, (e) => comun.avisar(comun.fallo(e), true)); }} />;
        }
        const acceso = { ...comun, editar: permisos[actual] === 'editar' };
        return (
          <>
            {actual === 'dashboard' && <Dashboard acceso={acceso} />}
            {actual === 'eventos' && <Eventos acceso={acceso} marca={marca} verAsistentes={Boolean(permisos.asistentes)} />}
            {actual === 'asistentes' && <Asistentes key={id} acceso={acceso} eventoId={id} marca={marca} />}
            {actual === 'convocatoria' && <Convocatoria acceso={acceso} />}
            {actual === 'resumen-lideres' && <PanelLideres acceso={acceso} />}
            {actual === 'lideres' && <Lideres acceso={acceso} verListados={Boolean(permisos.listados)} />}
            {actual === 'listados' && <Personas key={id} acceso={acceso} liderId={id} marca={marca} />}
            {actual === 'personal' && <TalentoHumano acceso={acceso} marca={marca} personaId={id} eliminar={usuario.total} />}
            {actual === 'resumen-personal' && <PanelPersonal acceso={acceso} abrirFichas={Boolean(permisos.personal)} />}
            {actual === 'cargos' && <Cargos acceso={acceso} />}
            {actual === 'configuracion' && <Configuracion acceso={acceso} alGuardar={alCambiarMarca} />}
          </>
        );
      }}
    </Marco>
  );
}
