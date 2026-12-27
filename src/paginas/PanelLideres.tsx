import { useEffect, useState } from 'react';
import { MdBadge, MdContactPhone, MdContacts, MdContentCopy, MdHowToReg, MdLocationCity } from 'react-icons/md';
import { api, type ResumenLideres } from '../api';
import { Barras, Cifra, Dona, Evolucion, numero, porcentaje, Tarjeta } from './Graficas';
import type { Acceso } from './Marco';
import { Repetidas } from './Repetidas';

const filas = (totales: Record<string, number>) => Object.entries(totales).map(([nombre, valor]) => ({ nombre, valor }));
const cantidad = (total: number, una: string, varias: string) => `${numero(total)} ${total === 1 ? una : varias}`;

/** Con `propio`, un líder ve el resumen de sus listas; sin él, un administrador ve el de todos. */
export function PanelLideres({ acceso, propio = false }: { acceso: Acceso; propio?: boolean }) {
  const [resumen, setResumen] = useState<ResumenLideres>();
  const [error, setError] = useState('');
  useEffect(() => {
    api.verResumenLideres(propio, acceso.token).then(setResumen, (e) => setError(acceso.fallo(e)));
  }, []);
  return (
    <main>
      <div className="titulo">
        <div>
          <h1>{propio ? 'Dashboard' : 'Dashboard de líderes'}</h1>
          <p>{propio ? 'Cómo van tus listas.' : 'Cómo crecen las listas y dónde están las personas.'}</p>
        </div>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!resumen && !error && <p className="cargando">Cargando datos…</p>}
      {resumen && !resumen.registros && (
        <section className="tarjeta vacio"><MdContacts /><p>{propio ? 'Cuando agregues personas verás aquí el resumen.' : 'Cuando los líderes agreguen personas verás aquí el resumen.'}</p></section>
      )}
      {resumen && resumen.registros > 0 && <Contenido resumen={resumen} acceso={acceso} propio={propio} />}
    </main>
  );
}

function Contenido({ resumen, acceso, propio }: { resumen: ResumenLideres; acceso: Acceso; propio: boolean }) {
  const { lideres, registros, personas } = resumen;
  const conListado = lideres.filter((l) => l.personas > 0).length;
  const total = Object.keys(resumen.ciudades).length;
  const contacto = registros - resumen.sinContacto;
  return (
    <>
      <dl className="cifras">
        {!propio && <Cifra icono={<MdBadge />} nombre="Líderes" valor={lideres.length} pie={`${numero(conListado)} con personas, ${cantidad(resumen.listas.length, 'lista', 'listas')}`} />}
        <Cifra icono={<MdContacts />} nombre="Personas distintas" valor={personas} pie={propio ? `en ${cantidad(resumen.listas.length, 'lista', 'listas')}` : `${numero(registros / Math.max(1, conListado))} por líder en promedio`} />
        <Cifra icono={<MdLocationCity />} nombre="Municipios" valor={total} pie={cantidad(Object.keys(resumen.departamentos).length, 'departamento', 'departamentos')} />
        <Cifra icono={<MdHowToReg />} nombre="Han ido a un evento" valor={resumen.asistieron} pie={`${porcentaje(resumen.asistieron, personas)} % de las personas`} />
        <Cifra icono={<MdContactPhone />} nombre="Con celular o correo" valor={contacto} pie={`${porcentaje(contacto, registros)} % de los registros`} />
        <Cifra icono={<MdContentCopy />} nombre="Con más de un líder" valor={resumen.repetidas} pie={propio ? 'De tus listas, también con otro líder' : 'El mismo documento en listas de varios'} />
      </dl>
      <Repetidas acceso={acceso} propio={propio} />

      <div className="tablero">
        <Evolucion
          titulo="Personas agregadas"
          datos={resumen.altas.map(({ dia, personas: nuevas }) => ({ inicia: `${dia}T12:00:00-05:00`, asistentes: nuevas }))}
          describir={(g) => <strong>{cantidad(g.asistencias, 'persona agregada', 'personas agregadas')}</strong>}
        />
        <Tarjeta titulo="Asistencia a eventos" detalle="Personas de las listas que han ido a alguno">
          <Dona parte={resumen.asistieron} total={personas} nombre="Han ido" resto="Aún no" />
        </Tarjeta>

        {!propio && (
          <Tarjeta doble titulo="Personas por líder" detalle={lideres.length > 10 ? 'Los 10 con más personas' : undefined}>
            <Barras avatar maximo={10} filas={lideres.map((l) => ({ nombre: l.nombre, detalle: [l.sector, l.ciudad].filter(Boolean).join(', '), valor: l.personas, clave: l.id }))} />
          </Tarjeta>
        )}
        <Tarjeta doble={propio} titulo="Personas por lista" detalle={resumen.listas.length > 5 ? 'Las 5 con más personas' : undefined}>
          <Barras filas={resumen.listas.map((l) => ({ nombre: l.nombre, detalle: propio ? l.ciudad : l.lider, valor: l.personas, clave: l.id }))} />
        </Tarjeta>
        {!propio && <Tarjeta titulo="Por sector" detalle="Sector del líder"><Barras total={registros} filas={filas(resumen.sectores)} /></Tarjeta>}

        <Tarjeta titulo="Por municipio" detalle={total > 5 ? 'Los 5 con más personas' : undefined}><Barras total={registros} filas={filas(resumen.ciudades)} /></Tarjeta>
        <Tarjeta titulo="Por tipo de zona"><Barras total={registros} filas={filas(resumen.zonas)} /></Tarjeta>
        <Tarjeta titulo="Por sexo"><Barras total={registros} filas={filas(resumen.sexos)} /></Tarjeta>
        {!propio && <Tarjeta titulo="Por departamento" detalle={Object.keys(resumen.departamentos).length > 5 ? 'Los 5 con más personas' : undefined}><Barras total={registros} filas={filas(resumen.departamentos)} /></Tarjeta>}
        <Tarjeta titulo="Datos de contacto">
          <dl className="revisar">
            <div><dt>Con celular</dt><dd>{numero(resumen.conCelular)}</dd></div>
            <div><dt>Con correo</dt><dd>{numero(resumen.conCorreo)}</dd></div>
            <div><dt>Sin celular ni correo</dt><dd>{numero(resumen.sinContacto)}</dd></div>
          </dl>
        </Tarjeta>
        {!propio && (
          <Tarjeta titulo="Líderes por revisar">
            <dl className="revisar">
              <div><dt>Sin personas en sus listas</dt><dd>{numero(lideres.length - conListado)}</dd></div>
              <div><dt>Con datos incompletos</dt><dd>{numero(lideres.filter((l) => !l.completo).length)}</dd></div>
              <div><dt>Inactivos</dt><dd>{numero(lideres.filter((l) => !l.activo).length)}</dd></div>
            </dl>
          </Tarjeta>
        )}
      </div>
    </>
  );
}
