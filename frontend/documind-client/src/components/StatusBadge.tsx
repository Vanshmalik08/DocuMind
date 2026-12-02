import { CircleCheck, Clock, TriangleAlert } from "lucide-react";
import type { ProcessingStatus } from "../types";
import { Spinner } from "./Spinner";

const STYLES: Record<ProcessingStatus, string> = {
  Ready: "bg-ok-soft text-ok",
  Processing: "bg-signal-soft text-signal",
  Pending: "bg-paper text-mute border border-rule",
  Failed: "bg-bad-soft text-bad",
};

const LABELS: Record<ProcessingStatus, string> = {
  Ready: "Ready",
  Processing: "Processing",
  Pending: "Queued",
  Failed: "Failed",
};

export function StatusBadge({ status }: { status: ProcessingStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[status]}`}>
      {status === "Ready" && <CircleCheck className="size-3.5" aria-hidden="true" />}
      {status === "Processing" && <Spinner className="size-3.5" />}
      {status === "Pending" && <Clock className="size-3.5" aria-hidden="true" />}
      {status === "Failed" && <TriangleAlert className="size-3.5" aria-hidden="true" />}
      {LABELS[status]}
    </span>
  );
}
