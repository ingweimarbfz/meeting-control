import type { Configuracion } from '../api';

/** Logo inicial: una mesa de reunión vista desde arriba. Toma los colores de la marca; public/logo.svg es la misma figura. */
export function LogoInicial() {
  return (
    <svg className="logo-inicial" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="var(--principal)" />
      <g fill="none" strokeWidth="6" strokeLinecap="round">
        <path stroke="var(--principal-tinta)" d="M24.99 12.74A20.5 20.5 0 0 1 39.01 12.74M49 43.46A20.5 20.5 0 0 1 37.65 51.71M26.35 51.71A20.5 20.5 0 0 1 15 43.46M11.51 32.72A20.5 20.5 0 0 1 15.85 19.38" />
        <path className="logo-acento" d="M48.15 19.38A20.5 20.5 0 0 1 52.49 32.72" />
      </g>
      <circle cx="32" cy="32" r="12.5" fill="var(--principal-tinta)" />
      <path d="m26 32.4 4.2 4.2 8-8.6" fill="none" stroke="var(--principal)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Marca({ marca }: { marca: Pick<Configuracion, 'logo' | 'nombre' | 'lema'> }) {
  const lema = marca.lema && <small className="lema">{marca.lema}</small>;
  return marca.logo
    ? <span className="marca-propia"><img className="logo" src={marca.logo} alt={marca.nombre} />{lema}</span>
    : <span className="marca-inicial"><LogoInicial /><span><strong className="logo-texto">{marca.nombre}</strong>{lema}</span></span>;
}
