"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { markOffersSeenAction } from "@/app/(site)/admin/requests/allocation-actions";

/** Runs once when the Volunteers page is actually opened (not on link prefetch). */
export function MarkOffersSeen({
  requestId,
  hadNew,
}: {
  requestId: string;
  hadNew: boolean;
}) {
  const router = useRouter();
  React.useEffect(() => {
    if (!hadNew) return;
    void markOffersSeenAction(requestId).then(() => router.refresh());
  }, [requestId, hadNew, router]);
  return null;
}
