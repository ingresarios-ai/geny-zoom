import { AdminConsoleClient } from "@/components/AdminConsoleClient";
import { isAuthorizedHost } from "@/lib/host-auth";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const authorized = await isAuthorizedHost();
  return <AdminConsoleClient initiallyAuthorized={authorized} />;
}
