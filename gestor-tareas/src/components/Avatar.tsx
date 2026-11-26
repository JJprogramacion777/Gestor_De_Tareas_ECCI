// Foto de Google si existe; si no, iniciales sobre un color de la paleta ECCI.
const COLORS = ["bg-brand text-white", "bg-accent text-white", "bg-gold text-brand-dark", "bg-sky-600 text-white", "bg-brand-dark text-gold"];

function initials(name: string) {
  // Ignora conectores ("de", "la") y lo que esté entre paréntesis.
  const words = name.replace(/\(.*?\)/g, "").split(/\s+/).filter(Boolean);
  const main = words.filter((w) => w.length > 2 && w[0] === w[0].toUpperCase());
  const res = (main.length ? main : words).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return res || "?";
}

function colorFor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

export function Avatar({
  name,
  image,
  size = 40,
  className = "",
}: {
  name: string;
  image?: string | null;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size, fontSize: size * 0.38 };
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt={name} style={style} referrerPolicy="no-referrer" className={`rounded-full object-cover ${className}`} />;
  }
  return (
    <span style={style} className={`inline-grid shrink-0 place-items-center rounded-full font-semibold ${colorFor(name)} ${className}`}>
      {initials(name)}
    </span>
  );
}
