import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { isAuthorizedHost } from "@/lib/host-auth";
import { getSessionByCode } from "@/lib/session-service";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const session = await getSessionByCode(code);
    if (!session) {
      return jsonNoStore({ error: "Sala no encontrada." }, 404);
    }

    if (!(await isAuthorizedHost(request, session.room_code))) {
      return jsonNoStore(
        { error: "Acceso denegado. Inicia sesión como anfitrión." },
        401
      );
    }

    const sb = getSupabaseAdmin();
    const { error } = await sb
      .from("geny_zoom_sessions")
      .delete()
      .eq("id", session.id);

    if (error) {
      return jsonNoStore({ error: error.message }, 400);
    }

    return jsonNoStore({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
