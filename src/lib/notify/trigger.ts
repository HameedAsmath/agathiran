import "server-only";
import { after } from "next/server";
import { dispatchPending } from "./dispatch";

/**
 * Deliver new notifications right after the response is sent (so the user isn't kept
 * waiting). The every-minute database job is the safety net if this doesn't run.
 */
export function triggerDispatch() {
  try {
    after(async () => {
      try {
        await dispatchPending(25);
      } catch {
        /* the scheduled job will retry */
      }
    });
  } catch {
    /* outside a request scope — the scheduled job will pick it up */
  }
}
