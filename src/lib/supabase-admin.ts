import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export class SupabaseConfigError extends Error {
  status = 503;
  constructor(message: string) {
    super(message);
    this.name = "SupabaseConfigError";
  }
}

function getSupabaseServerConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url) {
    throw new SupabaseConfigError(
      "Falta configurar NEXT_PUBLIC_SUPABASE_URL en las variables de entorno."
    );
  }
  if (!secretKey) {
    throw new SupabaseConfigError(
      "Falta configurar SUPABASE_SECRET_KEY (sb_secret_... o service_role) en las variables de entorno del servidor."
    );
  }
  return { url, secretKey };
}

export function getSupabaseAdmin(): SupabaseClient {
  const { url, secretKey } = getSupabaseServerConfig();
  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function broadcastSessionUpdate(
  roomCode: string,
  meta: Record<string, unknown> = {}
): Promise<void> {
  try {
    const { url, secretKey } = getSupabaseServerConfig();
    const res = await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
      },
      body: JSON.stringify({
        messages: [
          {
            topic: `geny-zoom:${roomCode}`,
            event: "state_updated",
            payload: {
              roomCode,
              ts: Date.now(),
              ...meta,
            },
          },
        ],
      }),
    });

    if (!res.ok) {
      console.warn(
        `[Realtime Broadcast] Error HTTP ${res.status} para sala ${roomCode}`
      );
    }
  } catch (err) {
    console.warn("[Realtime Broadcast] Falló el envío:", err);
  }
}
