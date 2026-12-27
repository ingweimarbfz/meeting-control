import { useEffect, useState } from 'react';
import { MdAssignmentLate, MdBeachAccess, MdChecklist, MdDescription, MdFactCheck, MdGroups, MdTaskAlt, MdWork } from 'react-icons/md';
import { api, type Pendiente, type ResumenPersonal } from '../api';
import { dia } from '../fechas';
import { Barras, Cifra, Dona, numero, Tarjeta } from './Graficas';
import type { Acceso } from './Marco';
import { ESTADOS } from './Soportes';

const TIPOS = { contrato: 'Contratos', soporte: 'Soportes', requisito: 'Requisitos', chequeo: 'Chequeos', vacaciones: 'Vacaciones' };
const POR_PAGINA = 15;

interface Props {
  acceso: Acceso;
  /** Falso si la cuenta no puede ver las hojas de vida. */
  abrirFichas: boolean;
}

export function PanelPersonal({ acceso, abrirFichas }: Props) {
  const [resumen, setResumen] = useState<ResumenPersonal>();
  const [error, setError] = useState('');
  useEffect(() => { api.verResumenPersonal(acceso.token).then(setResumen, (e) => setError(acceso.fallo(e))); }, []);
  return (
    <main>
      <div className="titulo">
        <div>
          <h1>Dashboard de personal</h1>
          <p>Contratos, cumplimiento y lo que falta por resolver en los equipos que puedes ver.</p>
        </div>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!resumen && !error && <p className="cargando">Cargando datos…</p>}
      {resumen && !resumen.activas && <section className="tarjeta vacio"><MdWork /><p>Cuando haya personas activas en las hojas de vida verás aquí el resumen.</p></section>}
      {resumen && resumen.activas > 0 && <Contenido resumen={resumen} abrirFichas={abrirFichas} />}
    </main>
  );
}

function Contenido({ resumen, abrirFichas }: { resumen: ResumenPersonal; abrirFichas: boolean }) {
  const { activas, contratos, pendientes } = resumen;
  const con = (estado: keyof typeof contratos) => contratos[estado] ?? 0;
  return (
    <>
      <dl className="cifras">
        <Cifra icono={<MdGroups />} nombre="Personas activas" valor={activas} pie={`${numero(resumen.inactivas)} ${resumen.inactivas === 1 ? 'inactiva' : 'inactivas'}`} />
        <Cifra icono={<MdTaskAlt />} nombre="Con todos los requisitos" valor={resumen.completas} pie={`Cumplimiento promedio: ${resumen.cumplimiento} %`} />
        <Cifra icono={<MdDescription />} nombre="Contratos por vencer" valor={con('por_vencer')} pie="En los próximos 30 días" />
        <Cifra icono={<MdDescription />} nombre="Sin contrato en curso" valor={con('vencido') + con('sin_contrato')} pie={`${numero(con('vencido'))} con contrato vencido`} />
        <Cifra icono={<MdAssignmentLate />} nombre="Soportes por renovar" valor={resumen.soportesPorVencer + resumen.soportesVencidos} pie={`${numero(resumen.soportesVencidos)} ${resumen.soportesVencidos === 1 ? 'ya venció' : 'ya vencieron'}`} />
        <Cifra icono={<MdFactCheck />} nombre="Requisitos sin soporte" valor={resumen.requisitosFaltantes} pie="Solo los obligatorios" />
        <Cifra icono={<MdChecklist />} nombre="Sin lista de chequeo" valor={resumen.sinChequeo} pie="Sin revisión en el último año" />
        <Cifra icono={<MdBeachAccess />} nombre="Con vacaciones acumuladas" valor={resumen.vacaciones.filter(({ saldo }) => saldo >= 15).length} pie="Un año o más sin tomar" />
      </dl>
      <div className="tablero">
        <Tarjeta titulo="Cumplimiento" detalle="Personas con todos los requisitos obligatorios al día">
          <Dona parte={resumen.completas} total={activas} nombre="Completas" resto="Con pendientes" />
        </Tarjeta>
        <Tarjeta titulo="Estado de los contratos">
          <Barras maximo={6} total={activas} filas={Object.entries(contratos).map(([estado, valor]) => ({ nombre: ESTADOS[estado as keyof typeof contratos][0], valor }))} />
        </Tarjeta>
        <Tarjeta titulo="Por tipo de contrato"><Barras total={activas} filas={Object.entries(resumen.tipos).map(([nombre, valor]) => ({ nombre, valor }))} /></Tarjeta>
        <Tarjeta titulo="Personas por jefe" detalle={resumen.jefes.length > 5 ? 'Los 5 con más personas' : undefined}>
          <Barras avatar filas={resumen.jefes.map((j) => ({ clave: j.id, nombre: j.nombre, detalle: `Cumplimiento promedio: ${j.cumplimiento} %`, valor: j.personas }))} />
        </Tarjeta>
        {resumen.vacaciones.length > 0 && (
          <Tarjeta titulo="Saldo de vacaciones" detalle={resumen.vacaciones.length > 5 ? 'Los 5 con más días hábiles' : 'Días hábiles por tomar'}>
            <Barras avatar filas={resumen.vacaciones.map((v) => ({ clave: v.id, nombre: v.nombre, detalle: v.proximas ? `Sale el ${dia(v.proximas)}` : 'Sin fecha programada', valor: Math.max(0, v.saldo) }))} />
          </Tarjeta>
        )}
        <Tarjeta doble={!resumen.vacaciones.length} titulo="Personas por cargo" detalle={resumen.cargos.length > 5 ? 'Los 5 con más personas' : undefined}>
          <Barras filas={resumen.cargos.map((c) => ({ clave: c.id, nombre: c.nombre, detalle: `Cumplimiento promedio: ${c.cumplimiento} %`, valor: c.personas }))} />
        </Tarjeta>
      </div>
      <Pendientes pendientes={pendientes} jefes={resumen.jefes} abrirFichas={abrirFichas} />
    </>
  );
}

function Pendientes({ pendientes, jefes, abrirFichas }: { pendientes: Pendiente[]; jefes: ResumenPersonal['jefes']; abrirFichas: boolean }) {
  const [tipo, setTipo] = useState<Pendiente['tipo'] | ''>('');
  const [cuantos, setCuantos] = useState(POR_PAGINA);
  const visibles = pendientes.filter((p) => !tipo || p.tipo === tipo);
  return (
    <section className="tarjeta tabla apilable por-resolver">
      <div className="conteo seccion-titulo">
        <h2>Por resolver</h2>
        <div className="selector" role="group" aria-label="Qué pendientes ver">
          {(['', ...Object.keys(TIPOS) as Pendiente['tipo'][]] as const).map((otro) => (
            <button key={otro} aria-pressed={otro === tipo} onClick={() => { setTipo(otro); setCuantos(POR_PAGINA); }}>{otro ? TIPOS[otro] : 'Todos'} ({pendientes.filter((p) => !otro || p.tipo === otro).length})</button>
          ))}
        </div>
      </div>
      {!visibles.length && <p className="vacio">No hay nada pendiente.</p>}
      {visibles.length > 0 && (
        <table>
          <thead><tr><th>Persona</th><th>Jefe</th><th>Pendiente</th><th>Prioridad</th></tr></thead>
          <tbody>
            {visibles.slice(0, cuantos).map((p) => (
              <tr key={p.id}>
                <th scope="row">{abrirFichas ? <a href={`#/admin/personal/${p.personaId}`}>{p.persona}</a> : p.persona}</th>
                <td>{jefes.find((j) => j.id === p.jefeId)?.nombre}</td>
                <td>{p.texto}</td>
                <td><span className={`estado ${p.urgente ? 'baja' : 'programado'}`}>{p.urgente ? 'Urgente' : 'Pronto'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {visibles.length > cuantos && <p className="conteo"><button className="boton-claro" onClick={() => setCuantos(cuantos + 50)}>Ver más ({visibles.length - cuantos})</button></p>}
    </section>
  );
}
