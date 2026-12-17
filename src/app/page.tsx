import Link from "next/link";
import { RoomJoinForm } from "@/components/RoomJoinForm";

export default function HomePage() {
  return (
    <div className="min-h-dvh flex flex-col max-w-6xl mx-auto w-full px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#2b403c]">
        <strong className="tracking-[0.18em] text-sm sm:text-base">
          ◈ INGRESARIOS <span className="text-[#c5ff48]">/ GENY LIVE</span>
        </strong>
        <nav aria-label="Navegación principal" className="flex flex-wrap gap-2">
          <Link
            href="/play"
            className="rounded-xl border border-[#40574b] bg-[#172820] px-4 py-2 text-sm font-bold hover:border-[#c5ff48]"
          >
            Entrenamiento individual
          </Link>
          <Link
            href="/admin"
            className="rounded-xl border border-[#40574b] bg-[#172820] px-4 py-2 text-sm font-bold hover:border-[#c5ff48]"
          >
            Consola Anfitrión
          </Link>
          <Link
            href="/zoom"
            className="rounded-xl bg-[#c5ff48] px-4 py-2 text-sm font-bold text-[#10180a]"
          >
            Vista Zoom
          </Link>
        </nav>
      </header>

      <main className="flex-1 py-8 space-y-6">
        <section className="geny-card p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-8 items-center">
          <div className="space-y-4">
            <p className="text-xs font-extrabold tracking-[0.24em] text-[#c5ff48] uppercase">
              TEMPORADA 01 / ZOOM + WEB EN VIVO
            </p>
            <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-[0.95]">
              GENY <br />
              <span className="text-[#c5ff48]">GAME NIGHT</span>
            </h1>
            <p className="text-base text-[#b9cbc1] max-w-xl leading-relaxed">
              Piensa. Experimenta. Evoluciona. Entrena tu criterio bajo
              incertidumbre en tiempo real durante sesiones de Zoom o desde
              cualquier navegador, sin arriesgar capital real.
            </p>
            <div className="pt-2 max-w-md">
              <RoomJoinForm />
            </div>
          </div>

          <div
            aria-hidden="true"
            className="w-44 h-44 sm:w-56 sm:h-56 rounded-full mx-auto grid place-items-center text-7xl text-[#eaffd1] shadow-[0_0_70px_rgba(170,255,57,0.2)]"
            style={{
              background:
                "radial-gradient(circle at 35% 25%, #edffac, #8de52d 22%, #193f23 58%, #07120c 78%)",
            }}
          >
            ◈
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <article className="geny-card p-6 flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold tracking-[0.2em] text-[#c5ff48]">
                01 / ARENA SOLO
              </p>
              <h2 className="text-xl font-bold mt-2">Tres desafíos PEDEM</h2>
              <p className="text-sm text-[#a9bcb1] mt-1">
                Decide, documenta tu hipótesis y descubre qué ocurre después a
                tu propio ritmo.
              </p>
            </div>
            <Link
              href="/play"
              className="inline-flex justify-center rounded-xl border border-[#40574b] bg-[#172820] px-4 py-2.5 text-sm font-bold hover:border-[#c5ff48]"
            >
              Entrenar ahora →
            </Link>
          </article>

          <article className="geny-card p-6 flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold tracking-[0.2em] text-[#c5ff48]">
                02 / ZOOM APPS
              </p>
              <h2 className="text-xl font-bold mt-2">Sesiones en vivo</h2>
              <p className="text-sm text-[#a9bcb1] mt-1">
                Integrado con Zoom Meetings y Webinars en Guest Mode para que tus
                clientes participen sin instalar nada.
              </p>
            </div>
            <Link
              href="/zoom"
              className="inline-flex justify-center rounded-xl border border-[#40574b] bg-[#172820] px-4 py-2.5 text-sm font-bold hover:border-[#c5ff48]"
            >
              Abrir vista Zoom →
            </Link>
          </article>

          <article className="geny-card p-6 flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold tracking-[0.2em] text-[#c5ff48]">
                03 / COMMAND CENTER
              </p>
              <h2 className="text-xl font-bold mt-2">Control y reportes</h2>
              <p className="text-sm text-[#a9bcb1] mt-1">
                Crea salas por cliente, controla fases en tiempo real y exporta
                hipótesis y aprendizajes en CSV.
              </p>
            </div>
            <Link
              href="/admin"
              className="inline-flex justify-center rounded-xl border border-[#40574b] bg-[#172820] px-4 py-2.5 text-sm font-bold hover:border-[#c5ff48]"
            >
              Ir al panel →
            </Link>
          </article>
        </section>
      </main>

      <footer className="pt-4 border-t border-[#253730] flex flex-wrap items-center justify-between gap-2 text-xs text-[#9aafa7]">
        <span>
          INGRESARIOS · Entrenamiento educativo con datos sintéticos. Sin
          operaciones reales ni promesas de rentabilidad.
        </span>
        <nav aria-label="Legal y soporte" className="flex gap-4">
          <Link href="/privacy" className="hover:text-[#c5ff48]">
            Privacidad
          </Link>
          <Link href="/terms" className="hover:text-[#c5ff48]">
            Términos
          </Link>
          <Link href="/support" className="hover:text-[#c5ff48]">
            Soporte
          </Link>
        </nav>
      </footer>
    </div>
  );
}
