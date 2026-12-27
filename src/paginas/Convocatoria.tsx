import { useEffect, useMemo, useState } from 'react';
import { MdCampaign, MdForum, MdHelpOutline, MdRecordVoiceOver } from 'react-icons/md';
import { api, type ConvocatoriaDeEvento } from '../api';
import { fechaCorta } from '../fechas';
import { normalizar } from '../texto';
import { AvatarEvento } from './EmojiEvento';
import { Barras, Cifra, numero, porcentaje, Tarjeta } from './Graficas';
import type { Acceso } from './Marco';

const PERIODOS = [['30', 'Últimos 30 días'], ['90', 'Últimos 90 días'], ['365', 'Último año'], ['', 'Toda la historia']] as const;

const sumar = (totales: Record<string, number>[]) => {
  const suma: Record<string, number> = {};
  totales.forEach((uno) => Object.entries(uno).forEach(([clave, valor]) => { suma[clave] = (suma[clave] ?? 0) + valor; }));
  return suma;
};
const total = (medios: Record<string, number>) => Object.values(medios).reduce((suma, valor) => suma + valor, 0);

/** El medio con más respuestas; si hay empate, todos los que empatan. */
function principales(medios: Record<string, number>) {
  const maximo = Math.max(0, ...Object.values(medios));
  return { maximo, nombres: Object.keys(medios).filter((medio) => medios[medio] === maximo) };
}

/** Junta los textos iguales aunque cambien las mayúsculas o las tildes. */
function agruparTextos<T extends { nombre: string }>(textos: T[]) {
  const grupos: Record<string, T & { clave: string; valor: number }> = {};
  textos.forEach((texto) => {
    const clave = normalizar(texto.nombre.trim());
    (grupos[clave] ??= { ...texto, clave, valor: 0 }).valor++;
  });
  return Object.values(grupos);
}

export function Convocatoria({ acceso }: { acceso: Acceso }) {
  const [todos, setTodos] = useState<ConvocatoriaDeEvento[]>();
  const [error, setError] = useState('');
  const [dias, setDias] = useState('90');
  const [evento, setEvento] = useState('');
  useEffect(() => {
    api.verConvocatoria(acceso.token).then(setTodos, (e) => setError(acceso.fallo(e)));
  }, []);
  const delPeriodo = useMemo(() => (todos ?? []).filter((e) => !dias || Date.parse(e.inicia) >= Date.now() - Number(dias) * 86400000), [todos, dias]);
  const eventos = evento ? delPeriodo.filter((e) => e.id === evento) : delPeriodo;

  return (
    <main>
      <div className="titulo">
        <div>
          <h1>Medios de convocatoria</h1>
          <p>Cómo se enteraron las personas que asistieron.</p>
        </div>
        {Boolean(todos?.length) && (
          <div className="fila">
            <label className="periodo"><span className="solo-lector">Evento</span>
              <select value={evento} onChange={(e) => setEvento(e.target.value)}>
                <option value="">Todos los eventos</option>
                {delPeriodo.map((e) => <option key={e.id} value={e.id}>{e.nombre}, {fechaCorta(e.inicia)}</option>)}
              </select>
            </label>
            <label className="periodo"><span className="solo-lector">Periodo</span>
              <select value={dias} onChange={(e) => { setDias(e.target.value); setEvento(''); }}>
                {PERIODOS.map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}
              </select>
            </label>
          </div>
        )}
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!todos && !error && <p className="cargando">Cargando datos…</p>}
      {todos?.length === 0 && <section className="tarjeta vacio"><MdCampaign /><p>Ningún evento hace esta pregunta todavía. Actívala al crear o editar un evento, en «Qué se pide al registrarse».</p></section>}
      {Boolean(todos?.length) && (total(sumar(eventos.map((e) => e.medios)))
        ? <Contenido eventos={eventos} />
        : <section className="tarjeta vacio"><MdCampaign /><p>Todavía no hay respuestas aquí. Prueba con otro evento o periodo.</p></section>)}
    </main>
  );
}

function Contenido({ eventos }: { eventos: ConvocatoriaDeEvento[] }) {
  const medios = sumar(eventos.map((e) => e.medios));
  const respuestas = total(medios);
  const asistentes = eventos.reduce((suma, e) => suma + e.asistentes, 0);
  const { nombres, maximo } = principales(medios);
  const lideres = agruparTextos(eventos.flatMap((e) => e.lideres));
  const otros = agruparTextos(eventos.flatMap((e) => e.otros.map((nombre) => ({ nombre }))));
  const porLider = eventos.reduce((suma, e) => suma + e.lideres.length, 0);
  return (
    <>
      <section className="medio-principal">
        <MdCampaign />
        <span><small>{nombres.length > 1 ? 'Empate entre los medios principales' : 'Medio principal'}</small><strong>{nombres.join(' y ')}</strong></span>
        <b>{porcentaje(maximo, respuestas)} %<small>{numero(maximo)} de {numero(respuestas)} respuestas</small></b>
      </section>
      <dl className="cifras">
        <Cifra icono={<MdForum />} nombre="Respuestas" valor={respuestas} pie={`de ${numero(asistentes)} asistencias en ${eventos.length === 1 ? '1 evento' : `${numero(eventos.length)} eventos`}`} />
        <Cifra icono={<MdRecordVoiceOver />} nombre="Llegaron por un líder" valor={porLider} pie={`${porcentaje(porLider, respuestas)} % de las respuestas`} />
        <Cifra icono={<MdHelpOutline />} nombre="Sin respuesta" valor={asistentes - respuestas} pie="Se registraron sin contestar" />
      </dl>
      <div className="tablero">
        <Tarjeta doble titulo="Personas por medio" detalle="De mayor a menor">
          <Barras maximo={50} total={respuestas} filas={Object.entries(medios).map(([nombre, valor]) => ({ nombre, valor }))} />
        </Tarjeta>
        <Tarjeta titulo="Líderes que más convocan" detalle="Según el nombre que escribió cada persona">
          {lideres.length
            ? <Barras avatar maximo={8} filas={lideres.map(({ nombre, valor, clave, registrado }) => ({ nombre, valor, clave, detalle: registrado ? 'Líder registrado' : 'No coincide con un líder registrado' }))} />
            : <p className="nota">Nadie ha dicho que llegó por un líder.</p>}
        </Tarjeta>
        {otros.length > 0 && <Tarjeta titulo="Otros medios" detalle="Lo que escribieron en «Otro»"><Barras maximo={8} filas={otros.map((o) => ({ ...o, detalle: o.valor === 1 ? '1 persona' : `${o.valor} personas` }))} /></Tarjeta>}
      </div>
      <section className="tarjeta tabla apilable por-convocatoria">
        <div className="tabla-titulo"><h2>Medio principal de cada evento</h2></div>
        <table>
          <thead><tr><th>Evento</th><th>Medio principal</th><th>Respuestas</th></tr></thead>
          <tbody>
            {eventos.map((e) => {
              const suyas = total(e.medios);
              const mejor = principales(e.medios);
              return (
                <tr key={e.id}>
                  <th scope="row"><div className="persona"><AvatarEvento emoji={e.emoji} /><span>{e.nombre}<small>{fechaCorta(e.inicia)}</small></span></div></th>
                  <td>{suyas ? <>{mejor.nombres.join(' y ')}<small>{porcentaje(mejor.maximo, suyas)} % de las respuestas</small></> : <small>Sin respuestas</small>}</td>
                  <td>{numero(suyas)} de {numero(e.asistentes)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </>
  );
}
