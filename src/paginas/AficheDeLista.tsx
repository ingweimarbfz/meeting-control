import { useState, type FormEvent } from 'react';
import { api, SITIO, type Configuracion, type Lista } from '../api';
import { aCampo, deCampo, fechaLarga, listaAbierta } from '../fechas';
import { AficheQr } from './AficheQr';
import { describirZona } from './CamposTerritorio';
import type { Acceso } from './Marco';

interface Props {
  lista: Lista;
  lider: string;
  propio: boolean;
  marca: Configuracion;
  acceso: Acceso;
  alCambiar: (lista: Lista) => void;
  alVolver: () => void;
}

export function AficheDeLista({ lista, lider, propio, marca, acceso, alCambiar, alVolver }: Props) {
  const [cierra, setCierra] = useState(lista.cierra && aCampo(lista.cierra));
  const [guardando, setGuardando] = useState(false);
  const abierta = listaAbierta(lista);

  const guardar = async (fecha: string) => {
    setGuardando(true);
    try {
      const guardada = await api.guardarLista(propio, { ...lista, cierra: fecha }, acceso.token);
      alCambiar(guardada);
      setCierra(guardada.cierra && aCampo(guardada.cierra));
      acceso.avisar(listaAbierta(guardada) ? `El QR recibe registros hasta el ${fechaLarga(guardada.cierra).toLowerCase()}.` : 'El QR quedó cerrado. Con otra fecha lo abres de nuevo.');
    } catch (e) {
      acceso.avisar(acceso.fallo(e), true);
    }
    setGuardando(false);
  };
  const enviar = (e: FormEvent) => { e.preventDefault(); void guardar(deCampo(cierra)); };

  return (
    <AficheQr
      titulo="QR de la lista"
      enlace={`${SITIO}#/l/${lista.codigo}`}
      archivo={`qr-lista-${lista.codigo}`}
      descripcion={`Código QR para registrarse en ${lista.nombre}`}
      marca={marca}
      acceso={acceso}
      invitacion="Regístrate en esta lista"
      pasos="Escanea con la cámara de tu celular y llena tus datos"
      alVolver={alVolver}
      opciones={(
        <form className="tarjeta cierre-qr campos no-imprimir" onSubmit={enviar}>
          <p>
            <span className={`estado ${abierta ? 'abierto' : 'baja'}`}>{abierta ? 'Abierto' : 'Cerrado'}</span>
            {abierta ? `Recibe registros hasta el ${fechaLarga(lista.cierra).toLowerCase()}.` : 'Nadie puede registrarse con el QR. Elige una fecha futura para abrirlo.'}
          </p>
          {acceso.editar && <div className="fila">
            <label>Fecha y hora de cierre
              <input type="datetime-local" required value={cierra} onChange={(e) => setCierra(e.target.value)} />
            </label>
            <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : abierta ? 'Cambiar fecha' : 'Abrir registro'}</button>
            {abierta && <button type="button" className="boton-claro" disabled={guardando} onClick={() => guardar(new Date().toISOString())}>Cerrar ahora</button>}
          </div>}
          <p className="nota">El QR es siempre el mismo: puedes cambiar la fecha las veces que quieras sin volver a imprimirlo.</p>
        </form>
      )}
    >
      <strong>{lista.nombre}</strong>
      <p>{lider}<br />{[describirZona(lista), lista.ciudad].filter((texto) => texto && !lista.nombre.includes(texto)).join(', ')}</p>
    </AficheQr>
  );
}
