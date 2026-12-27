import { MdAdminPanelSettings, MdBadge, MdContacts, MdDashboard, MdEvent, MdGroups, MdInsights, MdSettings } from 'react-icons/md';
import { api, type Configuracion as DatosMarca } from '../api';
import { Administradores } from './Administradores';
import { Asistentes } from './Asistentes';
import { Configuracion } from './Configuracion';
import { Dashboard } from './Dashboard';
import { Eventos } from './Eventos';
import { Lideres } from './Lideres';
import { Marco } from './Marco';
import { PanelLideres } from './PanelLideres';
import { Personas } from './Personas';

const MENU = [
  ['General', [['dashboard', 'Dashboard', MdDashboard]]],
  ['Reuniones', [['eventos', 'Eventos', MdEvent], ['asistentes', 'Asistentes', MdGroups]]],
  ['Líderes', [['resumen-lideres', 'Dashboard de líderes', MdInsights], ['lideres', 'Líderes', MdBadge], ['listados', 'Listados', MdContacts]]],
  ['Sistema', [['administradores', 'Administradores', MdAdminPanelSettings], ['configuracion', 'Configuración', MdSettings]]],
] as const;

interface Props {
  seccion?: string;
  id?: string;
  marca: DatosMarca;
  alCambiarMarca: (marca: DatosMarca) => void;
}

export function Admin({ seccion, id, marca, alCambiarMarca }: Props) {
  return (
    <Marco
      base="admin"
      rol="Administrador"
      titulo="Panel de administración"
      texto="Entra con la cuenta de Google autorizada como administrador."
      menu={MENU}
      seccion={seccion}
      marca={marca}
      entrar={api.verSesion}
      consultarAvisos={(token) => api.verAvisos(false, token)}
      destinos={{ repetida: '#/admin/resumen-lideres/repetidas', nueva: '#/admin/listados' }}
    >
      {(acceso, admin, actual) => (
        <>
          {actual === 'dashboard' && <Dashboard acceso={acceso} />}
          {actual === 'eventos' && <Eventos acceso={acceso} marca={marca} />}
          {actual === 'asistentes' && <Asistentes key={id} acceso={acceso} eventoId={id} marca={marca} />}
          {actual === 'resumen-lideres' && <PanelLideres acceso={acceso} />}
          {actual === 'lideres' && <Lideres acceso={acceso} />}
          {actual === 'listados' && <Personas key={id} acceso={acceso} liderId={id} marca={marca} />}
          {actual === 'administradores' && <Administradores acceso={acceso} propio={admin.correo} />}
          {actual === 'configuracion' && <Configuracion acceso={acceso} alGuardar={alCambiarMarca} />}
        </>
      )}
    </Marco>
  );
}
