"use client";

import { recordShareAction } from "@/app/(site)/opportunities/actions";
import { ShareButtons } from "./share-buttons";

/** Share buttons that record that a share was STARTED (we can't know if it was viewed). */
export function TrackedShareButtons({ requestId, url, title, signedIn }: { requestId: string; url: string; title: string; signedIn: boolean }) {
  return (
    <ShareButtons
      url={url}
      title={title}
      onShared={(channel) => {
        if (signedIn) void recordShareAction(requestId, channel).catch(() => undefined);
      }}
    />
  );
}
