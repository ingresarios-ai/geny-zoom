import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { getOrCreateSessionForZoomMeeting } from "@/lib/session-service";

const resolveSchema = z.object({
  meetingUUID: z.string().trim().min(3).max(160),
});

export async function POST(request: Request) {
  try {
    const body = resolveSchema.parse(await request.json());
    const session = await getOrCreateSessionForZoomMeeting(body.meetingUUID);
    return jsonNoStore({
      roomCode: session.room_code,
      title: session.title,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
