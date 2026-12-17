import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { isAuthorizedHost } from "@/lib/host-auth";
import {
  createSessionRecord,
  listSessionsWithCounts,
} from "@/lib/session-service";

const createSessionSchema = z.object({
  title: z.string().trim().min(2).max(80).optional(),
  roomCode: z.string().trim().min(3).max(16).optional(),
  zoomMeetingUuid: z.string().trim().min(3).max(120).optional(),
  scenarioIds: z.array(z.string().uuid()).min(1).max(10).optional(),
});

export async function GET(request: Request) {
  try {
    if (!(await isAuthorizedHost(request))) {
      return jsonNoStore({ error: "Se requiere acceso de anfitrión." }, 401);
    }
    const sessions = await listSessionsWithCounts();
    return jsonNoStore({ sessions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isAuthorizedHost(request))) {
      return jsonNoStore({ error: "Se requiere acceso de anfitrión." }, 401);
    }
    const body = createSessionSchema.parse(await request.json());
    const session = await createSessionRecord({
      title: body.title,
      roomCode: body.roomCode,
      zoomMeetingUuid: body.zoomMeetingUuid,
      scenarioIds: body.scenarioIds,
    });
    return jsonNoStore({ session }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
