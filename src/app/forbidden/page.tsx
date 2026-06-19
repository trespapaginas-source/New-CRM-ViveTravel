import Link from 'next/link';

export default function ForbiddenPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[#0B0F19] px-4 relative overflow-hidden">
      {/* Círculos decorativos de fondo con gradientes */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-red-900/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-900/10 rounded-full blur-[100px] pointer-events-none" />

      {/* Tarjeta Glassmorphic */}
      <div className="max-w-md w-full bg-slate-900/40 backdrop-blur-xl border border-red-500/20 rounded-2xl p-8 text-center shadow-2xl relative z-10">
        {/* Icono de advertencia */}
        <div className="mx-auto w-16 h-16 bg-red-950/40 border border-red-500/30 rounded-full flex items-center justify-center mb-6">
          <svg
            className="w-8 h-8 text-red-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>

        {/* Textos */}
        <h1 className="text-2xl font-bold tracking-tight text-slate-100 mb-2">
          Acceso Restringido
        </h1>
        <p className="text-slate-400 text-sm leading-relaxed mb-8">
          Tu rol de usuario actual no cuenta con los permisos necesarios para acceder a esta sección de la plataforma. Si consideras que esto es un error, por favor contacta al Administrador Maestro.
        </p>

        {/* Acciones */}
        <div className="space-y-3">
          <Link
            href="/dashboard"
            className="block w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl transition-all duration-200 shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 active:scale-[0.98]"
          >
            Volver al Inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
