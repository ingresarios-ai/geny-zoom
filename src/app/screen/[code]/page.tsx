import { LiveArenaClient } from "@/components/LiveArenaClient";
import { normalizeRoomCode } from "@/lib/game-rules";

export const dynamic = "force-dynamic";

export default async function ScreenPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const normalized = normalizeRoomCode(code);

  return <LiveArenaClient initialRoomCode={normalized} mode="screen" />;
}
