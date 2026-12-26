import type { Configuracion } from '../api';

export function Marca({ marca }: { marca: Pick<Configuracion, 'logo' | 'nombre'> }) {
  return marca.logo
    ? <img className="logo" src={marca.logo} alt={marca.nombre} />
    : <strong className="logo-texto">{marca.nombre}</strong>;
}
