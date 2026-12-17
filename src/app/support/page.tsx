import Link from "next/link";

export const metadata = {
  title: "Soporte",
};

export default function SupportPage() {
  const supportEmail =
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "soporte@ingresarios.com";

  return (
    <main className="min-h-dvh max-w-3xl mx-auto px-4 py-10 space-y-6">
      <Link href="/" className="text-xs font-bold text-[#c5ff48]">
        ← Volver a GENY GAME NIGHT
      </Link>
      <article className="geny-card p-6 sm:p-8 space-y-4">
        <h1 className="text-3xl font-black">Soporte y Guía Rápida</h1>
        <p className="text-sm leading-relaxed text-[#d4e2da]">
          ¿Tienes dudas durante una sesión en vivo o en la integración con Zoom?
          Contáctanos directamente en{" "}
          <a
            href={`mailto:${supportEmail}`}
            className="text-[#c5ff48] underline font-semibold"
          >
            {supportEmail}
          </a>
          .
        </p>
        <h2 className="text-lg font-bold text-[#c5ff48]">
          Cómo participar en una sesión en vivo
        </h2>
        <ol className="list-decimal pl-5 text-sm space-y-2 text-[#d4e2da]">
          <li>
            Si el anfitrión comparte la app dentro de Zoom, acéptala en el panel
            lateral (no necesitas instalar nada ni crear cuenta).
          </li>
          <li>
            Si entras desde móvil o navegador, abre el enlace{" "}
            <code className="text-[#c5ff48]">/room/CODIGO</code> compartido en
            el chat de la reunión.
          </li>
          <li>
            Escribe tu alias, registra tu decisión e hipótesis antes de que el
            anfitrión cierre la ronda y comparte tu aprendizaje al revelarse el
            resultado.
          </li>
        </ol>
      </article>
    </main>
  );
}
