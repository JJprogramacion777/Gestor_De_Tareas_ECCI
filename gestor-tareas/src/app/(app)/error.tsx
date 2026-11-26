"use client";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card mx-auto max-w-lg text-center">
      <h1 className="mb-2 text-lg font-semibold">No se pudo completar la acción</h1>
      <p className="mb-4 text-sm text-slate-600">{error.message || "Ocurrió un error inesperado."}</p>
      <button onClick={reset} className="btn btn-secondary">
        Volver a intentar
      </button>
    </div>
  );
}
