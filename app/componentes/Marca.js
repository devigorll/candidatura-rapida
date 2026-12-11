// Identidade visual do Candidatura Rápida.
// Símbolo: um arco em "C" (a trajetória de cada candidatura) com um ponto na
// abertura (a próxima oportunidade). Usa currentColor, então acompanha o tema.

export const SIMBOLO_ARCO = "M43.02 21.07A17 17 0 1 0 43.02 42.93";

export function Simbolo({ tamanho = 28, titulo = "Candidatura Rápida", ...props }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={titulo}
      {...props}
    >
      <path d={SIMBOLO_ARCO} stroke="currentColor" strokeWidth="7" />
      <circle cx="47" cy="32" r="4.5" fill="currentColor" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="marca">
      <span className="marca-selo" aria-hidden="true">
        <Simbolo tamanho={26} titulo="" />
      </span>
      <span className="marca-nome">
        candidatura<span>rápida</span>
      </span>
    </span>
  );
}
