// Shown instead of the router's own English screen when a screen fails to render.
export function RouteError() {
  return (
    <main className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col items-center justify-center gap-lg p-xl text-center">
      <h1 className="text-headline-md">Algo ha fallado</h1>
      <p className="text-body-md text-on-surface-variant">No se ha podido mostrar esta pantalla. Lo que está guardado no se ha perdido.</p>
      <button type="button" onClick={() => window.location.assign('/')} className="btn-primary w-full">
        Volver al inicio
      </button>
    </main>
  )
}
