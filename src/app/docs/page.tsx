import Link from "next/link";

export const metadata = {
  title: "Documentación Zoom App",
  description:
    "Guía oficial para instalar, usar y eliminar GENY GAME NIGHT en Zoom Meetings y Zoom Webinars.",
};

export default function DocsPage() {
  const supportEmail =
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "soporte@ingresarios.com";

  return (
    <main className="min-h-dvh max-w-3xl mx-auto px-4 py-10 space-y-6">
      <Link href="/" className="text-xs font-bold text-[#c5ff48]">
        ← Volver a GENY GAME NIGHT
      </Link>

      <article className="geny-card p-6 sm:p-8 space-y-6">
        <header className="space-y-2 border-b border-[#2b403c] pb-4">
          <p className="text-xs font-extrabold tracking-[0.2em] text-[#c5ff48] uppercase">
            ZOOM APP DOCUMENTATION · INGRESARIOS
          </p>
          <h1 className="text-3xl font-black">
            GENY GAME NIGHT — Zoom Setup &amp; User Guide
          </h1>
          <p className="text-sm text-[#a9bcb1]">
            Instructions for adding, using, and removing GENY GAME NIGHT inside
            Zoom Meetings and Zoom Webinars.
          </p>
        </header>

        <section className="space-y-2.5">
          <h2 className="text-xl font-bold text-[#c5ff48]">
            1. Adding the App (Prerequisites &amp; Installation)
          </h2>
          <ul className="list-disc pl-5 text-sm space-y-1.5 text-[#d4e2da]">
            <li>
              <strong>Requirements:</strong> Zoom Desktop Client v5.10.6 or
              higher (with Zoom Apps enabled on your account).
            </li>
            <li>
              <strong>Install from Marketplace:</strong> Visit the GENY GAME
              NIGHT listing on the{" "}
              <a
                href="https://marketplace.zoom.us/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#c5ff48] underline"
              >
                Zoom App Marketplace
              </a>{" "}
              and click <strong>Add</strong>.
            </li>
            <li>
              <strong>Authorize Permissions:</strong> Review and approve the
              requested in-client permissions (<code>zoomapp:inmeeting</code> and{" "}
              <code>zoomapp:inwebinar</code>) to launch the app inside Meetings
              and Webinars. Once authorized, Zoom opens the app automatically.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-xl font-bold text-[#c5ff48]">
            2. Using the App in Live Zoom Sessions
          </h2>
          <ol className="list-decimal pl-5 text-sm space-y-2 text-[#d4e2da]">
            <li>
              <strong>Open as Host:</strong> Start a Zoom Meeting or Webinar,
              click the <strong>Apps</strong> icon in the toolbar, and select{" "}
              <strong>GENY GAME NIGHT</strong>. The app automatically detects
              your host role and links a dedicated live room.
            </li>
            <li>
              <strong>Invite Participants (Guest Mode):</strong> Click{" "}
              <strong>&ldquo;Abrir a todos en Zoom&rdquo;</strong> inside the
              host controls to invite meeting participants in Guest Mode—no
              account or installation is required for attendees. You can also
              click <strong>&ldquo;Copiar link&rdquo;</strong> to share the
              backup web room URL (<code>/room/CODE</code>) in Zoom chat.
            </li>
            <li>
              <strong>Run Interactive Rounds:</strong> Use the host flow{" "}
              <strong>
                Abrir ronda → Cerrar votación → Revelar mercado → Siguiente
                ronda
              </strong>
              . Participants pick a stance (<em>Comprar</em>, <em>Vender</em>, or{" "}
              <em>Esperar</em>), document their hypothesis and invalidation
              criteria, and record a post-reveal takeaway.
            </li>
            <li>
              <strong>Manage &amp; Export:</strong> Open{" "}
              <Link href="/admin" className="text-[#c5ff48] underline">
                /admin
              </Link>{" "}
              to create custom rooms or scenarios, project{" "}
              <code>/screen/CODE</code> on screen share, or click{" "}
              <strong>Exportar CSV / JSON</strong> to download session
              submissions.
            </li>
          </ol>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-xl font-bold text-[#c5ff48]">
            3. Removing / Uninstalling the App
          </h2>
          <ol className="list-decimal pl-5 text-sm space-y-1.5 text-[#d4e2da]">
            <li>
              Log in to your Zoom account and navigate to the{" "}
              <a
                href="https://marketplace.zoom.us/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#c5ff48] underline"
              >
                Zoom App Marketplace
              </a>
              .
            </li>
            <li>
              Click <strong>Manage</strong> → <strong>Added Apps</strong> (or
              search for <strong>GENY GAME NIGHT</strong>).
            </li>
            <li>
              Select <strong>GENY GAME NIGHT</strong> and click{" "}
              <strong>Remove</strong>.
            </li>
          </ol>
          <p className="text-sm text-[#a9bcb1]">
            <strong>Effect of Removal:</strong> Revokes all Zoom in-client
            access immediately and sends a signed deauthorization notification
            to our server. GENY GAME NIGHT does not store Zoom OAuth tokens or
            personal Zoom profiles. To request deletion of historical session
            aliases or text submissions, follow the instructions in our{" "}
            <Link href="/privacy" className="text-[#c5ff48] underline">
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2 border-t border-[#2b403c] pt-4">
          <h2 className="text-lg font-bold text-[#c5ff48]">
            4. Support &amp; Troubleshooting
          </h2>
          <p className="text-sm text-[#d4e2da]">
            If participants cannot open the in-client app due to an older Zoom
            version or corporate restriction, share the backup web URL via{" "}
            <strong>Copiar link</strong>. For assistance, visit{" "}
            <Link href="/support" className="text-[#c5ff48] underline">
              /support
            </Link>{" "}
            or email{" "}
            <a
              href={`mailto:${supportEmail}`}
              className="text-[#c5ff48] underline font-semibold"
            >
              {supportEmail}
            </a>
            .
          </p>
        </section>
      </article>
    </main>
  );
}
