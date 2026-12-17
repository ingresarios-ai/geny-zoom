import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { SupabaseConfigError } from "./supabase-admin";

export function jsonNoStore(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof SupabaseConfigError) {
    return jsonNoStore({ error: err.message }, 503);
  }
  if (err instanceof ZodError) {
    const first = err.issues[0];
    return jsonNoStore(
      { error: first?.message || "Datos inválidos en la solicitud." },
      400
    );
  }
  const message =
    err instanceof Error ? err.message : "Error interno del servidor.";
  return jsonNoStore({ error: message }, 400);
}
