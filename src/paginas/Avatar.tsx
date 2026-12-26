interface Props {
  nombre: string;
  foto?: string;
}

const iniciales = (nombre: string) => {
  const palabras = nombre.replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean);
  return palabras.length ? (palabras[0][0] + (palabras[1]?.[0] ?? '')).toUpperCase() : '?';
};

export function Avatar({ nombre, foto }: Props) {
  // Google rechaza las fotos si la página envía su dirección.
  if (foto) return <img className="avatar" src={foto} alt="" referrerPolicy="no-referrer" />;
  return <span className="avatar" aria-hidden="true">{iniciales(nombre)}</span>;
}
