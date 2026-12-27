import { MdAdminPanelSettings, MdBadge, MdCampaign, MdContacts, MdDashboard, MdEvent, MdGroups, MdInsights, MdPerson, MdPlaylistAdd, MdSettings, MdWork, MdWorkspaces } from 'react-icons/md';
import { api, type Administrador, type Configuracion as DatosMarca } from '../api';
import { Asistentes } from './Asistentes';
import { Cargos } from './Cargos';
import { Configuracion } from './Configuracion';
import { Convocatoria } from './Convocatoria';
import { Dashboard } from './Dashboard';
import { Eventos } from './Eventos';
import { Lideres } from './Lideres';
import { Marco, type Menu } from './Marco';
import { PanelLideres } from './PanelLideres';
import { PerfilDeLider } from './PerfilDeLider';
import { Personas } from './Personas';
import { TalentoHumano } from './TalentoHumano';
import { Usuarios } from './Usuarios';

// La clave de cada módulo es la misma de MODULOS, en apps-script/Permisos.js.
export const MODULOS = [
  ['General', [['dashboard', 'Dashboard', MdDashboard]]],
  ['Reuniones', [['eventos', 'Eventos', MdEvent], ['asistentes', 'Asistentes', MdGroups], ['convocatoria', 'Medios de convocatoria', MdCampaign]]],
  ['Líderes', [['resumen-lideres', 'Dashboard de líderes', MdInsights], ['lideres', 'Líderes', MdBadge], ['listados', 'Listados', MdContacts]]],
  ['Talento Humano', [['personal', 'Hojas de vida', MdWork], ['cargos', 'Cargos y requisitos', MdWorkspaces]]],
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

/** Los avisos de todos los líderes, o solo los de sus listas si no tiene ese módulo. */
function avisosDe({ permisos, lider }: Administrador) {
  if (permisos['resumen-lideres']) {
    return {
      consultar: (token: string) => api.verAvisos(false, token),
      destinos: { repetida: '#/admin/resumen-lideres/repetidas', nueva: permisos.listados ? '#/admin/listados' : '#/admin/resumen-lideres' },
    };
  }
  return lider ? { consultar: (token: string) => api.verAvisos(true, token), destinos: { repetida: '#/admin/mi-resumen/repetidas', nueva: '#/admin/mis-listas' } } : undefined;
}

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
            {actual === 'personal' && <TalentoHumano acceso={acceso} eliminar={usuario.total} />}
            {actual === 'cargos' && <Cargos acceso={acceso} />}
            {actual === 'configuracion' && <Configuracion acceso={acceso} alGuardar={alCambiarMarca} />}
          </>
        );
      }}
    </Marco>
  );
}
