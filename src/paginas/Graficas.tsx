import { useState, type ReactNode } from 'react';
import { MdArrowDownward, MdArrowUpward, MdRemove } from 'react-icons/md';
import { agrupar, type Grupo } from '../fechas';
import { Avatar } from './Avatar';

const MAXIMO = 12;

export const numero = (valor: number) => valor.toLocaleString('es-CO', { maximumFractionDigits: 1 });
export const porcentaje = (parte: number, total: number) => (total ? Math.round((parte / total) * 100) : 0);

interface EvolucionProps {
  titulo: string;
  datos: { inicia: string; asistentes: number }[];
  /** Texto del globo de cada punto. */
  describir: (grupo: Grupo) => ReactNode;
}

export function Evolucion({ titulo, datos, describir }: EvolucionProps) {
  const [por, setPor] = useState<'semana' | 'mes'>('semana');
  const grupos = agrupar(datos, por, MAXIMO);
  return (
    <Tarjeta
      doble
      titulo={titulo}
      detalle={grupos.length === MAXIMO ? (por === 'semana' ? `Las últimas ${MAXIMO} semanas` : `Los últimos ${MAXIMO} meses`) : `Por ${por}`}
      accion={(
        <div className="selector">
          {(['semana', 'mes'] as const).map((opcion) => (
            <button key={opcion} aria-pressed={por === opcion} onClick={() => setPor(opcion)}>{opcion === 'semana' ? 'Semana' : 'Mes'}</button>
          ))}
        </div>
      )}
    >
      <Area grupos={grupos} describir={describir} />
    </Tarjeta>
  );
}

export function Tarjeta({ titulo, detalle, doble, accion, children }: { titulo: string; detalle?: string; doble?: boolean; accion?: ReactNode; children: ReactNode }) {
  return (
    <section className={doble ? 'tarjeta doble' : 'tarjeta'}>
      <header><div><h2>{titulo}</h2>{detalle && <small>{detalle}</small>}</div>{accion}</header>
      {children}
    </section>
  );
}

export function Cifra({ icono, nombre, valor, antes, pie }: { icono: ReactNode; nombre: string; valor: number; antes?: number; pie?: string }) {
  const cambio = antes ? Math.round(((valor - antes) / antes) * 100) : undefined;
  return (
    <div className="tarjeta">
      <dt>{nombre}<span className="cuadro">{icono}</span></dt>
      <dd>{numero(valor)}</dd>
      {pie && <dd className="cifra-pie">{pie}</dd>}
      {cambio !== undefined && (
        <dd className="cifra-pie">
          <span className={`estado ${cambio > 0 ? 'abierto' : cambio < 0 ? 'baja' : ''}`}>
            {cambio > 0 ? <MdArrowUpward /> : cambio < 0 ? <MdArrowDownward /> : <MdRemove />}{Math.abs(cambio)} %
          </span>
          frente al periodo anterior
        </dd>
      )}
      {antes === 0 && <dd className="cifra-pie">Sin datos en el periodo anterior</dd>}
    </div>
  );
}

/** La línea se estira con la tarjeta; los puntos y textos van aparte para no deformarse. */
function Area({ grupos, describir }: { grupos: Grupo[]; describir: EvolucionProps['describir'] }) {
  const maximo = Math.max(1, ...grupos.map((g) => g.asistencias));
  const x = (i: number) => ((i + 0.5) / grupos.length) * 100;
  const y = (valor: number) => 100 - (valor / maximo) * 100;
  const puntos = grupos.map((g, i) => `${x(i)},${y(g.asistencias)}`);
  return (
    <div className="area">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="relleno" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopOpacity=".28" /><stop offset="1" stopOpacity="0" /></linearGradient>
        </defs>
        {[0, 50, 100].map((alto) => <line key={alto} x1="0" x2="100" y1={alto} y2={alto} />)}
        {grupos.length > 1 && <path className="area-relleno" d={`M${x(0)},100 L${puntos.join(' L')} L${x(grupos.length - 1)},100 Z`} />}
        {grupos.length > 1 && <polyline points={puntos.join(' ')} />}
      </svg>
      <small className="area-escala" style={{ top: 26 }}>{numero(maximo)}</small>
      <ol>
        {grupos.map((g, i) => (
          <li key={i} tabIndex={0}>
            <span className="area-punto" style={{ top: `${y(g.asistencias)}%` }} />
            <span className="globo" style={{ top: `${y(g.asistencias)}%` }}>
              {describir(g)}
            </span>
            <small>{g.etiqueta}</small>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Dona({ parte, total, nombre, resto }: { parte: number; total: number; nombre: string; resto: string }) {
  const valor = porcentaje(parte, total);
  return (
    <div className="dona">
      <div>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="50" className="serie-2" />
          {/* El trazo blanco separa las dos partes sin depender del color. */}
          {valor > 0 && valor < 100 && <circle cx="60" cy="60" r="50" pathLength="100" strokeDasharray={`${valor + 2} 100`} strokeDashoffset="1" className="corte" />}
          {valor > 0 && <circle cx="60" cy="60" r="50" pathLength="100" strokeDasharray={`${valor} 100`} className="serie-1" />}
        </svg>
        <p><strong>{valor} %</strong><small>{nombre.toLowerCase()}</small></p>
      </div>
      <p className="leyenda">
        <span><i className="serie-1" />{nombre}: <b>{numero(parte)}</b></span>
        <span><i className="serie-2" />{resto}: <b>{numero(total - parte)}</b></span>
      </p>
    </div>
  );
}

export function Columnas({ datos }: { datos: { etiqueta: string; valor: number }[] }) {
  const maximo = Math.max(1, ...datos.map((d) => d.valor));
  return (
    <ul className="columnas-verticales">
      {datos.map((d) => (
        <li key={d.etiqueta}>
          <strong>{d.valor ? numero(d.valor) : ''}</strong>
          <i className={d.valor === maximo ? 'mayor' : undefined} style={{ height: `${(d.valor / maximo) * 110}px` }} />
          <small>{d.etiqueta}</small>
        </li>
      ))}
    </ul>
  );
}

interface FilaBarra {
  nombre: string;
  /** Hace falta si dos filas pueden llamarse igual. */
  clave?: string;
  detalle?: string;
  valor: number;
}

/** Con `total` agrega el porcentaje de cada fila. */
export function Barras({ filas, total, avatar, maximo: cuantas = 5 }: { filas: FilaBarra[]; total?: number; avatar?: boolean; maximo?: number }) {
  const visibles = [...filas].sort((a, b) => b.valor - a.valor).slice(0, cuantas);
  const maximo = Math.max(1, ...visibles.map((f) => f.valor));
  return (
    <ul className="barras">
      {visibles.map((f) => (
        <li key={f.clave ?? f.nombre}>
          {avatar && <Avatar nombre={f.nombre} />}
          <div>
            <p><span>{f.nombre}</span><strong>{numero(f.valor)}</strong></p>
            <i><b style={{ width: `${(f.valor / maximo) * 100}%` }} /></i>
            {(f.detalle || total) && <small>{f.detalle ?? `${porcentaje(f.valor, total!)} %`}</small>}
          </div>
        </li>
      ))}
    </ul>
  );
}
