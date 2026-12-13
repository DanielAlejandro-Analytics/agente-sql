import Link from "next/link";
import evalData from "@/lib/eval-data.json";

const LEVELS = [
  { key: "facil", name: "Fáciles", note: "una tabla" },
  { key: "media", name: "Medias", note: "uniones y grupos" },
  { key: "dificil", name: "Difíciles", note: "subconsultas y ventanas" },
];

export const evalDate = new Date(evalData.date).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Santiago" });
export const evalScore = `${evalData.cases.filter((c) => c.ok).length} de ${evalData.total}`;

// Una casilla por pregunta del eval, del mismo ancho en los tres niveles; las rojas son los fallos.
export function Ruler() {
  return (
    <div>
      <ul className="space-y-4">
        {LEVELS.map(({ key, name, note }) => {
          const cases = evalData.cases.filter((c) => c.level === key);
          return (
            <li key={key} className="grid gap-x-6 gap-y-1 md:grid-cols-[11rem_minmax(0,1fr)] md:items-center">
              <p className="leading-tight">
                <span className="font-semibold">{name}</span>: {cases.filter((c) => c.ok).length} de {cases.length}
                <span className="text-sm text-muted max-md:ml-2 md:block">{note}</span>
              </p>
              <ol className="ruler">
                {cases.map((c, i) => (
                  <li key={c.id}>
                    <Link
                      href={`/resultados#${c.id}`}
                      title={c.question}
                      aria-label={`${c.id}, ${c.ok ? "correcta" : "incorrecta"}: ${c.question}`}
                      className="ruler-cell"
                      data-bad={c.ok ? undefined : ""}
                    >
                      {i + 1}
                    </Link>
                  </li>
                ))}
              </ol>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 max-w-[70ch] text-sm leading-relaxed text-pretty text-muted">
        Una respuesta es correcta si el SQL devuelve exactamente las mismas filas que otro escrito a mano antes de correr el modelo ({evalData.model}). Con 30 preguntas, cada
        una mueve el resultado 3,3 puntos. La explicación en español no se mide.
      </p>
    </div>
  );
}
