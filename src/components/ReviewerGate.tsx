import type { ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useReviewer } from "@/hooks/useReviewer";
import ReviewerNdaGate from "./ReviewerNdaGate";
import ReviewerRestrictions from "./ReviewerRestrictions";

export default function ReviewerGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { status } = useReviewer();
  if (!user) return <>{children}</>;
  if (status.isLoading) return <div style={{ minHeight: "100vh" }} aria-hidden="true" />;
  // a failed check (a signed-out session, the server away) shows the page as it is: the server itself refuses reviewer
  // content before the agreement, so the old "access check failed" screen guarded nothing (owner, 2026-12-02: removed)
  if (status.isError) return <>{children}</>;
  if (!status.data?.isReviewer) return <>{children}</>;
  if (!status.data.ndaAccepted) return <ReviewerNdaGate />;
  // the guided tour and page hints went with the classic view (owner, 2026-11-24): the agreement and the restrictions stay
  return <><ReviewerRestrictions />{children}</>;
}
