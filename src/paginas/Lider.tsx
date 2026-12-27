import { MdContacts, MdInsights, MdPerson } from 'react-icons/md';
import { api, type Configuracion, type PerfilLider } from '../api';
import { Marco } from './Marco';
import { PanelLideres } from './PanelLideres';
import { PerfilDeLider } from './PerfilDeLider';
import { Personas } from './Personas';

const MENU = [
  ['Mi equipo', [['listado', 'Mis listas', MdContacts], ['resumen', 'Dashboard', MdInsights]]],
  ['Cuenta', [['datos', 'Mis datos', MdPerson]]],
] as const;

export function Lider({ seccion, marca }: { seccion?: string; marca: Configuracion }) {
  return (
    <Marco<PerfilLider>
      base="lider"
      rol={() => 'Líder'}
      titulo="Acceso de líderes"
      texto="Entra con la cuenta de Google que registró el administrador."
      menu={() => MENU}
      seccion={seccion}
      marca={marca}
      entrar={api.verLider}
      avisos={() => ({ consultar: (token) => api.verAvisos(true, token), destinos: { repetida: '#/lider/resumen/repetidas', nueva: '#/lider/listado' } })}
    >
      {(acceso, lider, actual, cambiar) => {
        // Sin sus datos completos no puede agregar personas.
        if (!lider.completo || actual === 'datos') return <PerfilDeLider acceso={acceso} lider={lider} alGuardar={cambiar} />;
        if (actual === 'resumen') return <PanelLideres acceso={acceso} propio />;
        return <Personas acceso={acceso} marca={marca} lider={lider} />;
      }}
    </Marco>
  );
}
