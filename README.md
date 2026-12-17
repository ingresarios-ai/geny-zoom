# GENY ZOOM LIVE — Producción (Vercel + Supabase + Zoom Apps)

Aplicación web full-stack en **Next.js (App Router) + TypeScript + Tailwind CSS** y **Supabase (PostgreSQL + Realtime Broadcast)** para operar dinámicas educativas en vivo dentro de **Zoom Meetings**, **Zoom Webinars** y navegadores web.

---

## 1. Variables de entorno

Copia `.env.example` a `.env.local` (en local) y configura las mismas variables en **Vercel → Project Settings → Environment Variables**:

| Variable | Uso |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL de tu proyecto `geny-lab-app` (`https://jlwrhdlkffxqnwphtrzh.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_...`) usada solo para escuchar **Realtime Broadcast** |
| `SUPABASE_SECRET_KEY` | Secret key (`sb_secret_...` o `service_role`) en **Supabase → Settings → API Keys**. Solo corre en el servidor |
| `HOST_PIN` | Tu contraseña/PIN de anfitrión para acceder a `/admin` y controles fuera de Zoom |
| `NEXT_PUBLIC_APP_URL` | URL pública en Vercel sin barra final (ej. `https://live.tudominio.com`) |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Correo visible en `/privacy` y `/support` |
| `ZOOM_CLIENT_ID` | Client ID de tu **General App** en Zoom Marketplace |
| `ZOOM_CLIENT_SECRET` | Client Secret de tu **General App** (también descifra `X-Zoom-App-Context`) |
| `ZOOM_WEBHOOK_SECRET_TOKEN` | Secret Token de **Features → Access** en Zoom Marketplace (valida el endpoint de desautorización) |

> **Base de datos**: Las 4 tablas nuevas viven en `geny-lab-app` con prefijo `geny_zoom_` (`geny_zoom_scenarios`, `geny_zoom_sessions`, `geny_zoom_participants`, `geny_zoom_submissions`) y RLS habilitado sin políticas anónimas. No modifican ninguna tabla existente.

---

## 2. Cómo operarlo desde el Día 1 (mientras Zoom aprueba la app)

1. Despliega la carpeta `geny-zoom-live` en **Vercel** con tu dominio HTTPS.
2. Entra a `https://tu-dominio.com/admin` con tu `HOST_PIN`.
3. Crea una sala para tu sesión (o usa una existente) y copia el enlace de participantes (`/room/CODIGO`).
4. Comparte `/screen/CODIGO` en tu pantalla de Zoom y pega el link `/room/CODIGO` en el chat de Zoom para que tus clientes jueguen en tiempo real desde navegador o celular.
5. Al terminar, descarga todas las decisiones, hipótesis, invalidaciones y aprendizajes en **CSV** o **JSON**.

---

## 3. Configuración en Zoom App Marketplace

1. Entra a [Zoom App Marketplace](https://marketplace.zoom.us/) → **Develop → Build App → General App** (User-managed).
2. En **Basic Information / App Credentials**:
   - **OAuth Redirect URL**: `https://tu-dominio.com/api/zoom/callback`
   - **OAuth Allow Lists**: `https://tu-dominio.com`
3. En **Surface → Zoom Apps**:
   - Activa **Zoom Apps** en **Meetings** y **Webinars**.
   - **Home URL**: `https://tu-dominio.com/zoom`
   - **Domain Allow List**: `tu-dominio.com`, `appssdk.zoom.us`, `jlwrhdlkffxqnwphtrzh.supabase.co`
4. En **Features** (dentro de Surface / Zoom App):
   - Activa **Guest Mode** (permite que tus clientes participen sin instalar ni iniciar sesión).
   - Activa **Collaborate Mode**.
5. En **Scopes**:
   - Agrega `zoomapp:inmeeting` (y `zoomapp:inwebinar` si está disponible en tu plan) con justificación educativa para sesiones interactivas en vivo.
6. En **App Listing / Support**:
   - **Privacy Policy URL**: `https://tu-dominio.com/privacy`
   - **Terms of Use URL**: `https://tu-dominio.com/terms`
   - **Support URL**: `https://tu-dominio.com/support`
   - **Deauthorization Notification Endpoint URL**: `https://tu-dominio.com/api/zoom/deauthorize` (configurando `ZOOM_WEBHOOK_SECRET_TOKEN` en Vercel)
7. **Instrucciones para el revisor de Zoom**:
   - Indica que el anfitrión abre la app desde *Apps* en una reunión o webinar, luego presiona **"Abrir a todos en Zoom"** (`sendAppInvitationToAllParticipants` / `startCollaborate`), y que un segundo participante en *Guest Mode* recibe la invitación, escribe un alias público y vota en tiempo real. También puedes incluir un `HOST_PIN` temporal de prueba si el revisor prueba fuera del contexto de anfitrión.

---

## 4. Comandos locales

```bash
npm install
npm test
npm run build
npm run dev
```
