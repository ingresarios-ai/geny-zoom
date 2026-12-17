import Link from "next/link";

export const metadata = {
  title: "Términos de Uso",
};

export default function TermsPage() {
  return (
    <main className="min-h-dvh max-w-3xl mx-auto px-4 py-10 space-y-6">
      <Link href="/" className="text-xs font-bold text-[#c5ff48]">
        ← Volver a GENY GAME NIGHT
      </Link>
      <article className="geny-card p-6 sm:p-8 space-y-4">
        <h1 className="text-3xl font-black">Términos de Uso</h1>
        <p className="text-sm text-[#a9bcb1]">
          Última actualización: Diciembre 2026 · INGRESARIOS / GENY LIVE
        </p>
        <h2 className="text-lg font-bold text-[#c5ff48]">
          1. Finalidad exclusivamente educativa
        </h2>
        <p className="text-sm leading-relaxed text-[#d4e2da]">
          Todas las gráficas, precios, escenarios y puntuaciones XP de GENY GAME
          NIGHT son sintéticos y tienen un propósito estrictamente formativo.
          Nada dentro de esta plataforma constituye asesoría financiera,
          recomendación de inversión ni promesa de rentabilidad.
        </p>
        <h2 className="text-lg font-bold text-[#c5ff48]">
          2. Uso aceptable
        </h2>
        <p className="text-sm leading-relaxed text-[#d4e2da]">
          Los participantes se comprometen a utilizar alias respetuosos y no
          introducir información personal sensible ni confidencial en los campos
          de texto libre de la dinámica.
        </p>
        <h2 className="text-lg font-bold text-[#c5ff48]">
          3. Disponibilidad
        </h2>
        <p className="text-sm leading-relaxed text-[#d4e2da]">
          El servicio se ofrece tal cual para sesiones en vivo y entrenamiento
          educativo. El anfitrión puede reiniciar o cerrar una sala en cualquier
          momento.
        </p>
      </article>
    </main>
  );
}
