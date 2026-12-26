interface Props {
  titulo: string;
  texto?: string;
  alReintentar?: () => void;
}

export function Mensaje({ titulo, texto, alReintentar }: Props) {
  return (
    <main className="mensaje">
      <h1>{titulo}</h1>
      {texto && <p>{texto}</p>}
      {alReintentar && <button className="boton" onClick={alReintentar}>Intentar de nuevo</button>}
    </main>
  );
}
