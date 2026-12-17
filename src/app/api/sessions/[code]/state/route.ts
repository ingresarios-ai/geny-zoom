import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { getSessionPublicState } from "@/lib/session-service";

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const participantToken = request.headers.get("x-participant-token");
    const state = await getSessionPublicState(code, participantToken);
    if (!state) {
      return jsonNoStore(
        { error: "No encontramos una sala con ese código." },
        404
      );
    }
    return jsonNoStore(state);
  } catch (err) {
    return handleApiError(err);
  }
}
