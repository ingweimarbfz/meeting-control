import { useCallback, useEffect, useRef, useState } from 'react';
import { MdAssignmentLate, MdBeachAccess, MdChecklist, MdClose, MdDescription, MdFactCheck, MdNotifications, MdPeopleAlt, MdPersonAdd, MdRefresh } from 'react-icons/md';
import type { Aviso, Avisos } from '../api';
import { dia, fechaYHora } from '../fechas';

const CADA = 120000;
const MAXIMO_LEIDOS = 600;
const FILTROS = [['', 'Todos'], ['repetida', 'Repetidas'], ['nueva', 'Registros'], ['contrato', 'Contratos'], ['soporte', 'Soportes'], ['requisito', 'Requisitos'], ['chequeo', 'Chequeos'], ['vacaciones', 'Vacaciones']] as const;
const ICONOS = { repetida: <MdPeopleAlt />, nueva: <MdPersonAdd />, contrato: <MdDescription />, soporte: <MdAssignmentLate />, requisito: <MdFactCheck />, chequeo: <MdChecklist />, vacaciones: <MdBeachAccess /> };
const esUrgente = ({ tipo, urgente }: Aviso) => tipo === 'repetida' || Boolean(urgente);

interface Props {
  /** Los avisos leídos se recuerdan en este navegador, por cuenta. */
  cuenta: string;
  consultar: () => Promise<Avisos>;
  /** Cambia después de cada acción para volver a consultar. */
  cambios: number;
  /** Página donde se atiende cada aviso. Solo están los tipos que recibe esta cuenta. */
  destinos: Partial<Record<Aviso['tipo'], string>>;
}

function leerLeidos(clave: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(clave) ?? '[]');
  } catch {
    return [];
  }
}

export function Campana({ cuenta, consultar, cambios, destinos }: Props) {
  const clave = `avisos.leidos.${cuenta}`;
  const [datos, setDatos] = useState<Avisos>();
  const [leidos, setLeidos] = useState(() => new Set(leerLeidos(clave)));
  const [abierta, setAbierta] = useState(false);
  const [filtro, setFiltro] = useState('');
  const [cargando, setCargando] = useState(false);
  const [emergentes, setEmergentes] = useState<Pick<Aviso, 'id' | 'tipo' | 'titulo' | 'mensaje' | 'personaId'>[]>([]);
  const mostrados = useRef(new Set(leidos));
  const caja = useRef<HTMLDivElement>(null);
  const consulta = useRef(consultar);
  consulta.current = consultar;

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const nuevos = await consulta.current();
      setDatos(nuevos);
      const porMostrar = nuevos.avisos.filter(({ id }) => !mostrados.current.has(id));
      porMostrar.forEach(({ id }) => mostrados.current.add(id));
      if (porMostrar.length > 2) {
        setEmergentes([{ id: 'resumen', tipo: (porMostrar.find(esUrgente) ?? porMostrar[0]).tipo, titulo: `Tienes ${porMostrar.length} avisos nuevos`, mensaje: 'Revísalos en la campana.' }]);
      } else if (porMostrar.length) setEmergentes(porMostrar);
    } catch {
      // Sin conexión o con la sesión vencida: se intenta en la próxima consulta.
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    void cargar();
    const siVisible = () => { if (document.visibilityState === 'visible') void cargar(); };
    const reloj = setInterval(siVisible, CADA);
    document.addEventListener('visibilitychange', siVisible);
    return () => { clearInterval(reloj); document.removeEventListener('visibilitychange', siVisible); };
  }, [cargar]);
  useEffect(() => {
    if (!cambios) return;
    // Espera un momento para agrupar varios cambios seguidos.
    const reloj = setTimeout(cargar, 1500);
    return () => clearTimeout(reloj);
  }, [cambios, cargar]);
  useEffect(() => {
    if (!emergentes.length) return;
    const reloj = setTimeout(() => setEmergentes([]), 7000);
    return () => clearTimeout(reloj);
  }, [emergentes]);
  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: PointerEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierta(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierta(false); };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', tecla); };
  }, [abierta]);

  const marcar = (ids: string[]) => {
    const todos = new Set([...leidos, ...ids]);
    setLeidos(todos);
    try {
      localStorage.setItem(clave, JSON.stringify([...todos].slice(-MAXIMO_LEIDOS)));
    } catch {
      // Modo privado: vuelven a salir como nuevos en la próxima visita.
    }
  };
  const ir = ({ id, tipo, personaId }: Pick<Aviso, 'id' | 'tipo' | 'personaId'>) => {
    marcar([id]);
    setAbierta(false);
    setEmergentes([]);
    window.location.hash = `${destinos[tipo] ?? ''}${personaId ? `/${personaId}` : ''}`;
    // Si la página ya estaba abierta, la dirección no cambia y hay que moverse hasta la tabla.
    if (tipo === 'repetida') document.getElementById('repetidas')?.scrollIntoView({ behavior: 'smooth' });
  };

  const avisos = datos?.avisos ?? [];
  const sinLeer = avisos.filter(({ id }) => !leidos.has(id));
  const visibles = avisos.filter(({ tipo }) => !filtro || tipo === filtro);
  return (
    <div className="campana" ref={caja}>
      <button className="boton-icono" title="Notificaciones" aria-label={`Notificaciones, ${sinLeer.length} sin leer`} aria-expanded={abierta} onClick={() => { setAbierta(!abierta); setEmergentes([]); }}>
        <MdNotifications />
        {sinLeer.length > 0 && <b className={sinLeer.some(esUrgente) ? 'urgente' : ''}>{sinLeer.length > 99 ? '99+' : sinLeer.length}</b>}
      </button>
      {abierta && (
        <section className="campana-panel" role="dialog" aria-label="Notificaciones">
          <header>
            <strong>Notificaciones</strong>
            <button className="enlace" disabled={!sinLeer.length} onClick={() => marcar(sinLeer.map(({ id }) => id))}>Marcar como leídas</button>
            <button className="boton-icono" title="Actualizar" aria-label="Actualizar las notificaciones" disabled={cargando} onClick={cargar}><MdRefresh /></button>
          </header>
          <div className="campana-filtros">
            {FILTROS.filter(([tipo]) => !tipo || destinos[tipo]).map(([tipo, nombre]) => (
              <button key={tipo} aria-pressed={filtro === tipo} onClick={() => setFiltro(tipo)}>{nombre} <b>{avisos.filter((a) => !tipo || a.tipo === tipo).length}</b></button>
            ))}
          </div>
          <ul>
            {visibles.map((aviso) => (
              <li key={aviso.id}>
                <button className={leidos.has(aviso.id) ? '' : 'sin-leer'} onClick={() => ir(aviso)}>
                  <i className={`${aviso.tipo} ${aviso.urgente ? 'urgente' : ''}`}>{ICONOS[aviso.tipo]}</i>
                  <span><strong>{aviso.titulo}</strong><small>{aviso.mensaje}</small><small>{aviso.fecha.length === 10 ? `Desde el ${dia(aviso.fecha)}` : fechaYHora(aviso.fecha)}</small></span>
                </button>
              </li>
            ))}
          </ul>
          {!visibles.length && <p className="vacio">{datos ? 'No hay avisos.' : cargando ? 'Cargando avisos…' : 'No pudimos cargar los avisos. Actualiza para intentar de nuevo.'}</p>}
          {datos && datos.total > avisos.length && <p className="nota">Ves los {avisos.length} más recientes de {datos.total}. En los dashboards están todos.</p>}
        </section>
      )}
      <div className="emergentes" role="status">
        {emergentes.map((aviso) => {
          const { id, tipo, titulo, mensaje } = aviso;
          return (
          <div key={id} className={`emergente ${tipo}`}>
            <i>{ICONOS[tipo]}</i>
            <button onClick={() => { if (id === 'resumen') { setAbierta(true); setEmergentes([]); } else ir(aviso); }}><strong>{titulo}</strong><span>{mensaje}</span></button>
            <button aria-label="Cerrar aviso" onClick={() => setEmergentes((lista) => lista.filter((otro) => otro.id !== id))}><MdClose /></button>
          </div>
          );
        })}
      </div>
    </div>
  );
}
