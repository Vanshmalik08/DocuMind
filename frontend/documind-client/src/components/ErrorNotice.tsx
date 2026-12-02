import { CircleAlert } from "lucide-react";

type ErrorNoticeProps = { message: string; onRetry?: () => void; className?: string };

export function ErrorNotice({ message, onRetry, className = "" }: ErrorNoticeProps) {
  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-control border border-[#e3b0aa] bg-bad-soft px-4 py-3 text-sm text-bad ${className}`}
    >
      <span className="flex items-start gap-2">
        <CircleAlert className="mt-0.5 size-4 flex-none" aria-hidden="true" />
        <span>{message}</span>
      </span>
      {onRetry && (
        <button type="button" className="btn btn-danger btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
