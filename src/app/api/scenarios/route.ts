import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { isAuthorizedHost } from "@/lib/host-auth";
import { listAllScenarios } from "@/lib/session-service";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const createScenarioSchema = z.object({
  title: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(300),
  pastPrices: z.array(z.number().finite().positive()).min(5).max(60),
  futurePrices: z.array(z.number().finite().positive()).min(2).max(30),
  lesson: z.string().trim().min(5).max(400),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

export async function GET(request: Request) {
  try {
    if (!(await isAuthorizedHost(request))) {
      return jsonNoStore({ error: "Se requiere acceso de anfitrión." }, 401);
    }
    const scenarios = await listAllScenarios(false);
    return jsonNoStore({ scenarios });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isAuthorizedHost(request))) {
      return jsonNoStore({ error: "Se requiere acceso de anfitrión." }, 401);
    }

    const body = createScenarioSchema.parse(await request.json());
    const baseSlug = body.title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
    const slug = `${baseSlug || "escenario"}-${Date.now().toString(36)}`;

    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("geny_zoom_scenarios")
      .insert({
        slug,
        title: body.title,
        description: body.description,
        past_prices: body.pastPrices,
        future_prices: body.futurePrices,
        lesson: body.lesson,
        sort_order: body.sortOrder ?? 10,
        is_active: true,
      })
      .select("*")
      .single();

    if (error) {
      return jsonNoStore({ error: error.message }, 400);
    }
    return jsonNoStore({ scenario: data }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
