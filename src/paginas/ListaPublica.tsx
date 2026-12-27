import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MdCheckCircle, MdPerson, MdPersonAdd, MdPlace } from 'react-icons/md';
import { api, type Configuracion, type ErrorApi, type ListaPublica as DatosLista } from '../api';
import { fechaLarga, hora } from '../fechas';
import { leerIdentidad } from '../google';
import { conReintentos } from '../local';
import { BotonGoogle } from './BotonGoogle';
import { CamposPersona, PERSONA_VACIA } from './CamposPersona';
import { CamposTerritorio, describirZona } from './CamposTerritorio';
import { Marca } from './Marca';
import { Mensaje } from './Mensaje';
import { PieContacto } from './PieContacto';

/** Lo que abre el QR de una lista: cualquier persona se registra con ese líder, sin entrar con una cuenta. */
export function ListaPublica({ codigo, marca }: { codigo: string; marca: Configuracion }) {
  const [lista, setLista] = useState<DatosLista>();
  const [error, setError] = useState<ErrorApi>();
  const cargar = () => {
    setError(undefined);
    api.verLista(codigo).then(setLista, setError);
  };
  useEffect(cargar, [codigo]);

  if (error) {
    const noExiste = error.codigo === 'lista_no_existe';
    return <Mensaje titulo={noExiste ? 'Lista no encontrada' : 'No pudimos abrir la lista'} texto={error.message} alReintentar={noExiste ? undefined : cargar} />;
  }
  if (!lista) return <Mensaje titulo="Cargando lista…" />;
  const zona = describirZona(lista);
  return (
    <div className="celular">
      <header className="cabecera-evento">
        <Marca marca={marca} />
        <h1>{lista.nombre}</h1>
        <p><MdPerson />Líder: {lista.lider}</p>
        <p><MdPlace />{[!lista.nombre.includes(zona) && zona, lista.ciudad, lista.departamento].filter(Boolean).join(', ')}</p>
      </header>
      <main className="cuerpo-evento">
        {lista.abierta
          ? <Formulario lista={lista} marca={marca} />
          : <p>El registro en esta lista está cerrado. Habla con {lista.lider} para que lo abra; este mismo QR seguirá funcionando.</p>}
        <PieContacto marca={marca} />
      </main>
    </div>
  );
}

function Formulario({ lista, marca }: { lista: DatosLista; marca: Configuracion }) {
  const { departamento, ciudad, zonaTipo, zonaNombre } = lista;
  // Casi siempre la persona vive en el lugar de la lista: puede cambiarlo.
  const inicial = { ...PERSONA_VACIA, departamento, ciudad, zonaTipo, zonaNombre };
  const [datos, setDatos] = useState(inicial);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [sinGoogle, setSinGoogle] = useState(false);
  const [resultado, setResultado] = useState<{ nombre: string; hora: string }>();
  // El mismo identificador en cada reintento evita guardar dos veces a la persona.
  const id = useRef(crypto.randomUUID());
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), [resultado]);
  const cambiar = (cambio: Partial<typeof datos>) => setDatos((actual) => ({ ...actual, ...cambio }));

  const registrar = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      const recibo = await conReintentos(() => api.registrarEnLista({ ...datos, id: id.current, codigo: lista.codigo, autorizacionVersion: marca.autorizacionVersion }));
      setResultado({ nombre: datos.nombre, hora: recibo.hora });
    } catch (fallo) {
      setError((fallo as Error).message);
    }
    setEnviando(false);
  };

  if (resultado) {
    return (
      <div className="confirmacion">
        <span className="sello bien"><MdCheckCircle /></span>
        <h2 ref={titulo} tabIndex={-1}>Quedaste en la lista</h2>
        <dl>
          <div><dt>Nombre</dt><dd>{resultado.nombre}</dd></div>
          <div><dt>Lista</dt><dd>{lista.nombre}</dd></div>
          <div><dt>Líder</dt><dd>{lista.lider}</dd></div>
          <div><dt>Hora</dt><dd>{hora(resultado.hora)}</dd></div>
        </dl>
        <button className="boton" onClick={() => { id.current = crypto.randomUUID(); setDatos(inicial); setResultado(undefined); }}><MdPersonAdd />Registrar a otra persona</button>
      </div>
    );
  }
  return (
    <form onSubmit={registrar} className="campos">
      {!sinGoogle && (
        <div className="con-google">
          <p>Llena tu nombre y tu correo con Google, o escríbelos tú.</p>
          <BotonGoogle alEntrar={(token) => { const { nombre, correo } = leerIdentidad(token); cambiar({ nombre, correo }); }} alFallar={() => setSinGoogle(true)} />
        </div>
      )}
      <fieldset disabled={enviando}>
        <CamposPersona datos={datos} cambiar={cambiar} />
        <CamposTerritorio datos={datos} cambiar={cambiar} />
        <label className="casilla">
          <input type="checkbox" required checked={datos.mayorDeEdad} onChange={(e) => cambiar({ mayorDeEdad: e.target.checked })} />
          Soy mayor de 18 años
        </label>
        <label className="casilla">
          <input type="checkbox" required checked={datos.autoriza} onChange={(e) => cambiar({ autoriza: e.target.checked })} />
          <span>{marca.textoListados}</span>
        </label>
        <p className="nota">Si registras a otra persona, léele la autorización y márcala solo si está de acuerdo.</p>
        <button className="boton">{enviando ? 'Enviando…' : 'Registrarme en la lista'}</button>
      </fieldset>
      <div role="alert" className="aviso error">{error}</div>
      <p className="nota">Registro abierto hasta el {fechaLarga(lista.cierra).toLowerCase()}.</p>
    </form>
  );
}
