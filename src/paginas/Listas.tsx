import { useState, type FormEvent } from 'react';
import { MdAdd, MdDelete, MdEdit } from 'react-icons/md';
import { api, type DatosLista, type Lista, type Territorio } from '../api';
import { CamposTerritorio, describirZona } from './CamposTerritorio';
import { Dialogo } from './Dialogo';
import type { Acceso } from './Marco';

const cuantas = (total: number) => `${total} ${total === 1 ? 'persona' : 'personas'}`;

interface Props {
  listas: Lista[];
  /** Personas de todas estas listas. */
  total: number;
  elegida: string;
  alElegir: (id: string) => void;
  alCrear: () => void;
  alEditar: (lista: Lista) => void;
  alEliminar: (lista: Lista) => void;
}

/** Tarjetas para elegir una lista. Editar y eliminar aparecen en la elegida. */
export function TarjetasDeListas({ listas, total, elegida, alElegir, alCrear, alEditar, alEliminar }: Props) {
  return (
    <div className="listas" role="group" aria-label="Listas">
      <div className="lista">
        <button aria-pressed={!elegida} onClick={() => alElegir('')}><strong>Todas</strong><small>{cuantas(total)}</small></button>
      </div>
      {listas.map((lista) => {
        const zona = describirZona(lista);
        // El nombre casi siempre es el de la zona: no hace falta repetirlo.
        const lugar = lista.nombre.includes(zona) ? lista.ciudad : `${zona}, ${lista.ciudad}`;
        return (
          <div className="lista" key={lista.id}>
            <button aria-pressed={lista.id === elegida} onClick={() => alElegir(lista.id)}>
              <strong>{lista.nombre}</strong>
              <small>{lugar}</small>
              <small>{cuantas(lista.personas)}</small>
            </button>
            {lista.id === elegida && (
              <div>
                <button className="boton-icono" title="Editar lista" aria-label={`Editar la lista ${lista.nombre}`} onClick={() => alEditar(lista)}><MdEdit /></button>
                {lista.personas === 0 && <button className="boton-icono peligro" title="Eliminar lista" aria-label={`Eliminar la lista ${lista.nombre}`} onClick={() => alEliminar(lista)}><MdDelete /></button>}
              </div>
            )}
          </div>
        );
      })}
      <button className="lista-nueva" onClick={alCrear}><MdAdd />Nueva lista</button>
    </div>
  );
}

interface FormularioProps {
  lista?: Lista;
  liderId: string;
  /** Lugar con el que empieza una lista nueva. */
  lugar: Pick<Territorio, 'departamento' | 'ciudad'>;
  propio: boolean;
  acceso: Acceso;
  alCerrar: () => void;
  alGuardar: (lista: Lista) => void;
}

export function FormularioDeLista({ lista, liderId, lugar, propio, acceso, alCerrar, alGuardar }: FormularioProps) {
  const [datos, setDatos] = useState<DatosLista>(lista ?? { nombre: '', zonaTipo: '', zonaNombre: '', liderId, ...lugar });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const cambiar = (cambio: Partial<DatosLista>) => setDatos((actual) => ({ ...actual, ...cambio }));

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    try {
      alGuardar(await api.guardarLista(propio, datos, acceso.token));
    } catch (e) {
      setError(acceso.fallo(e));
      setGuardando(false);
    }
  };

  return (
    <Dialogo titulo={lista ? 'Editar lista' : 'Nueva lista'} ancho alCerrar={alCerrar}>
      <form onSubmit={guardar} className="campos">
        <div className="dialogo-cuerpo">
          <div className="rejilla"><CamposTerritorio datos={datos} cambiar={cambiar} /></div>
          <label><span>Nombre de la lista <small>(opcional)</small></span>
            <input maxLength={80} autoComplete="off" value={datos.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} />
            <small>Si lo dejas vacío usamos el lugar, por ejemplo «Barrio 7 de Agosto».</small>
          </label>
          <p role="alert" className="aviso error">{error}</p>
        </div>
        <footer>
          <button type="button" className="boton-claro" onClick={alCerrar}>Cancelar</button>
          <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar lista'}</button>
        </footer>
      </form>
    </Dialogo>
  );
}
