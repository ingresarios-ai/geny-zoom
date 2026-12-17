import Link from "next/link";

export const metadata = {
  title: "Política de Privacidad",
};

export default function PrivacyPage() {
  const supportEmail =
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "soporte@ingresarios.com";

  return (
    <main className="min-h-dvh max-w-3xl mx-auto px-4 py-10 space-y-6">
      <Link href="/" className="text-xs font-bold text-[#c5ff48]">
        ← Volver a GENY GAME NIGHT
      </Link>
      <article className="geny-card p-6 sm:p-8 space-y-4">
        <h1 className="text-3xl font-black">Política de Privacidad</h1>
        <p className="text-sm text-[#a9bcb1]">
          Última actualización: Diciembre 2026 · INGRESARIOS / GENY LIVE
        </p>
        <p className="text-sm leading-relaxed text-[#d4e2da]">
          GENY GAME NIGHT es una aplicación interactiva educativa diseñada para
          entrenamientos en vivo dentro de Zoom Meetings, Zoom Webinars y
          navegadores web.
        </p>
        <h2 className="text-lg font-bold text-[#c5ff48]">
          1. Datos que recopilamos
        </h2>
        <ul className="list-disc pl-5 text-sm space-y-1.5 text-[#d4e2da]">
          <li>
            <strong>Alias público:</strong> el nombre o apodo elegido
            voluntariamente por el participante al entrar a una sala.
          </li>
          <li>
            <strong>Respuestas educativas:</strong> decisiones simuladas
            (Comprar, Vender, Esperar), hipótesis, condiciones de invalidación
            y aprendizajes escritos durante la sesión.
          </li>
          <li>
            <strong>Contexto mínimo de Zoom:</strong> cuando la app se abre
            dentro de Zoom, leemos únicamente el identificador de la reunión y
            el rol (anfitrión o participante) mediante el encabezado cifrado de
            Zoom para vincular la sala correcta. Los asistentes en Guest Mode no
            requieren iniciar sesión.
          </li>
        </ul>
        <h2 className="text-lg font-bold text-[#c5ff48]">
          2. Uso, retención y almacenamiento
        </h2>
        <p className="text-sm leading-relaxed text-[#d4e2da]">
          Los datos se utilizan exclusivamente para mostrar la dinámica en
          tiempo real, calcular los puntos de documentación (XP) y permitir al
          anfitrión exportar el resumen de la sesión. No vendemos datos a
          terceros ni recopilamos información financiera o bancaria real. El
          anfitrión puede eliminar una sala y todas sus respuestas en cualquier
          momento desde el panel administrativo.
        </p>
        <h2 className="text-lg font-bold text-[#c5ff48]">
          3. Derechos de los titulares de datos (Data Subject Rights)
        </h2>
        <p className="text-sm leading-relaxed text-[#d4e2da]">
          De acuerdo con las leyes de protección de datos aplicables (incluyendo
          GDPR, CCPA y LFPDPPP), cualquier usuario o participante tiene derecho
          a:
        </p>
        <ul className="list-disc pl-5 text-sm space-y-1.5 text-[#d4e2da]">
          <li>
            <strong>Acceso y portabilidad:</strong> solicitar confirmación de
            los datos asociados a su alias o sesión y recibir una copia en
            formato CSV o JSON.
          </li>
          <li>
            <strong>Rectificación:</strong> solicitar la corrección de datos o
            alias inexactos.
          </li>
          <li>
            <strong>Eliminación / Supresión:</strong> solicitar el borrado
            definitivo de sus registros y respuestas de una sesión.
          </li>
          <li>
            <strong>Oposición y limitación:</strong> restringir o retirar su
            consentimiento en cualquier momento (incluyendo la desinstalación
            desde Zoom App Marketplace).
          </li>
        </ul>
        <h2 className="text-lg font-bold text-[#c5ff48]">
          4. Cómo ejercer tus derechos y contacto
        </h2>
        <p className="text-sm leading-relaxed text-[#d4e2da]">
          Para ejercer cualquiera de estos derechos o solicitar la eliminación
          de registros, envía un correo a{" "}
          <a
            href={`mailto:${supportEmail}`}
            className="text-[#c5ff48] underline"
          >
            {supportEmail}
          </a>{" "}
          indicando el código de sala y tu alias. Responderemos en un plazo
          máximo de 15 días hábiles (y siempre dentro de los 30 días naturales).
        </p>
      </article>
    </main>
  );
}
