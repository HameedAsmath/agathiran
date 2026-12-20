import { getPushInfo } from "@/lib/data/push";
import { NotificationReminder } from "./notification-reminder";

/** Put this near the top of a front page for a signed-in person. Shows nothing when all is well. */
export async function NotificationCheck({ userId }: { userId: string }) {
  return <NotificationReminder info={await getPushInfo(userId)} />;
}
