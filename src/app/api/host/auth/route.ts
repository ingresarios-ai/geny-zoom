import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import {
  HOST_COOKIE_NAME,
  isAuthorizedHost,
  signHostToken,
  verifyHostPin,
} from "@/lib/host-auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const authSchema = z.object({
  pin: z.string().min(1, "Ingresa el PIN de anfitrión."),
});

export async function GET(request: Request) {
  try {
    const authorized = await isAuthorizedHost(request);
    return jsonNoStore({ authorized });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`host-auth:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return new Response(
        JSON.stringify({
          error: `Demasiados intentos. Espera ${limit.retryAfterSec} segundos antes de reintentar.`,
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
            "Retry-After": String(limit.retryAfterSec),
          },
        }
      );
    }

    if (!process.env.HOST_PIN?.trim()) {
      return jsonNoStore(
        { error: "HOST_PIN no está configurado en el servidor." },
        503
      );
    }

    const body = authSchema.parse(await request.json());
    if (!verifyHostPin(body.pin)) {
      return jsonNoStore({ error: "PIN de anfitrión incorrecto." }, 401);
    }

    const token = signHostToken({ role: "host", via: "pin" });
    const response = jsonNoStore({ authorized: true, token });
    response.cookies.set(HOST_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE() {
  const response = jsonNoStore({ authorized: false });
  response.cookies.delete(HOST_COOKIE_NAME);
  return response;
}
