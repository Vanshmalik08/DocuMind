import { FileText } from "lucide-react";
import { Link } from "react-router-dom";
import type { SourceDto } from "../types";
import { sourceHref } from "../utils/links";

type SourceStubProps = {
  source: SourceDto;
  /** 1-based number shown on the stub and used by the [n] markers in the answer. */
  index: number;
  id?: string;
  active?: boolean;
  onActiveChange?: (active: boolean) => void;
  /** When false the stub is a plain illustration (used on the sign-in page). */
  linkable?: boolean;
};

/**
 * The citation. A folded-corner sheet in the answer's margin that shows the
 * page number large, the document it came from, and the quoted passage
 * highlighted. Click it to open that page.
 */
export function SourceStub({ source, index, id, active = false, onActiveChange, linkable = true }: SourceStubProps) {
  const hasPage = source.pageNumber != null;
  const label = `Source ${index}: ${source.documentName}${hasPage ? `, page ${source.pageNumber}` : ""}`;

  const body = (
    <span className="flex gap-3 py-3 pl-3 pr-6">
      <span className="flex w-11 flex-none flex-col items-center">
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-[3px] bg-marker px-1 text-[0.7rem] font-bold text-ink group-data-[active=true]:bg-ink group-data-[active=true]:text-white">
          {index}
        </span>
        {hasPage ? (
          <>
            <span className="mt-1.5 font-serif text-[1.9rem] font-medium leading-none tabular-nums">{source.pageNumber}</span>
            <span className="mt-0.5 text-[0.6875rem] text-mute">page</span>
          </>
        ) : (
          <>
            <FileText className="mt-2 size-6 text-ink-soft" aria-hidden="true" />
            <span className="mt-0.5 text-[0.6875rem] text-mute">passage</span>
          </>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.8125rem] font-semibold">{source.documentName}</span>
        <span className="stub-passage mt-1 line-clamp-4 block">
          <mark>{source.snippet}</mark>
        </span>
      </span>
    </span>
  );

  const shared = {
    id,
    "data-active": active,
    onMouseEnter: () => onActiveChange?.(true),
    onMouseLeave: () => onActiveChange?.(false),
    onFocus: () => onActiveChange?.(true),
    onBlur: () => onActiveChange?.(false),
  };

  if (!linkable) {
    return (
      <div className="stub group" {...shared}>
        {body}
      </div>
    );
  }

  return (
    <Link to={sourceHref(source)} className="stub group" aria-label={label} {...shared}>
      {body}
    </Link>
  );
}
