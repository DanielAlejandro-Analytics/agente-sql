import { AnswerError, ask, type AskStep } from "@/lib/agent";
import { QuotaError } from "@/lib/llm";
import { MAX_QUESTION, takeQuota } from "@/lib/quota";
import { SqlTimeoutError } from "@/lib/sql";

export type AskEvent = AskStep | { type: "start"; remaining: number } | { type: "done"; explanation: string } | { type: "error"; error: string };

export async function POST(request: Request) {
  let question: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_QUESTION * 4) return Response.json({ error: "Petición demasiado grande." }, { status: 413 });
    ({ question } = JSON.parse(raw));
  } catch {
    return Response.json({ error: "Petición inválida." }, { status: 400 });
  }
  if (typeof question !== "string" || question.trim().length < 3 || question.length > MAX_QUESTION) {
    return Response.json({ error: `Escribe una pregunta de 3 a ${MAX_QUESTION} caracteres.` }, { status: 400 });
  }

  // En Vercel, el primer valor de x-forwarded-for es la IP del visitante.
  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const quota = takeQuota(visitor);
  if (!quota.ok) {
    const error =
      quota.reason === "global"
        ? "El demo llegó a su límite de preguntas de hoy. Vuelve mañana."
        : "Llegaste al límite de preguntas de hoy. Vuelve mañana.";
    return Response.json({ error, remaining: quota.remaining }, { status: 429 });
  }

  // Una línea JSON por avance: SQL, filas y explicación llegan apenas existen.
  const { remaining } = quota;
  const encoder = new TextEncoder();
  let open = true;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: AskEvent) => {
        if (open) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      send({ type: "start", remaining });
      try {
        const { explanation } = await ask(question.trim(), {
          onStep: (step) => {
            if (!open) throw new AnswerError("Cancelado."); // sin visitante no se gasta más cuota
            send(step);
          },
        });
        send({ type: "done", explanation });
      } catch (e) {
        send({ type: "error", error: messageFor(e) });
      }
      if (open) controller.close();
    },
    cancel() {
      open = false;
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}

function messageFor(e: unknown): string {
  if (e instanceof AnswerError) return e.message;
  if (e instanceof SqlTimeoutError) return "La consulta tardó demasiado. Prueba con una pregunta más acotada.";
  if (e instanceof QuotaError) return "Se agotó la cuota gratuita del modelo por ahora. Intenta más tarde.";
  console.error(e);
  return "No se pudo generar la respuesta.";
}
