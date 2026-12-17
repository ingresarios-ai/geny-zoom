import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { isAuthorizedHost } from "@/lib/host-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const patchScenarioSchema = z.object({
  title: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().min(5).max(300).optional(),
  pastPrices: z.array(z.number().finite().positive()).min(5).max(60).optional(),
  futurePrices: z.array(z.number().finite().positive()).min(2).max(30).optional(),
  lesson: z.string().trim().min(5).max(400).optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await isAuthorizedHost(request))) {
      return jsonNoStore({ error: "Se requiere acceso de anfitrión." }, 401);
    }

    const { id } = await context.params;
    const body = patchScenarioSchema.parse(await request.json());

    const updates: Record<string, unknown> = {};
    if (body.title !== undefined) updates.title = body.title;
    if (body.description !== undefined) updates.description = body.description;
    if (body.pastPrices !== undefined) updates.past_prices = body.pastPrices;
    if (body.futurePrices !== undefined) updates.future_prices = body.futurePrices;
    if (body.lesson !== undefined) updates.lesson = body.lesson;
    if (body.sortOrder !== undefined) updates.sort_order = body.sortOrder;
    if (body.isActive !== undefined) updates.is_active = body.isActive;

    if (Object.keys(updates).length === 0) {
      return jsonNoStore({ error: "No hay cambios por guardar." }, 400);
    }

    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("geny_zoom_scenarios")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return jsonNoStore({ error: error.message }, 400);
    }
    return jsonNoStore({ scenario: data });
  } catch (err) {
    return handleApiError(err);
  }
}
