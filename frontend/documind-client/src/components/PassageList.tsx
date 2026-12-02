import { useEffect, useRef } from "react";
import type { ChunkDto } from "../types";

type PageGroup = { page: number | null; chunks: ChunkDto[] };

function groupByPage(chunks: ChunkDto[]): PageGroup[] {
  const groups: PageGroup[] = [];
  for (const chunk of chunks) {
    const last = groups[groups.length - 1];
    if (last && last.page === chunk.pageNumber) last.chunks.push(chunk);
    else groups.push({ page: chunk.pageNumber, chunks: [chunk] });
  }
  return groups;
}

type PassageListProps = {
  chunks: ChunkDto[];
  /** Page number to highlight, usually from a citation link. */
  citedPage: number | null;
  /** True when the list scrolls inside its own box (next to the PDF) instead of with the page. */
  contained?: boolean;
};

/** The text DocuMind extracted, grouped by page. The cited page is highlighted in the same yellow as the citation that led here. */
export function PassageList({ chunks, citedPage, contained = false }: PassageListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const groups = groupByPage(chunks);
  const hasCited = citedPage !== null && groups.some((g) => g.page === citedPage);

  useEffect(() => {
    if (!hasCited) return;
    const container = containerRef.current;
    const target = container?.querySelector<HTMLElement>('[data-cited="true"]');
    if (!container || !target) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (container.scrollHeight > container.clientHeight + 1) {
      container.scrollTo({ top: Math.max(target.offsetTop - 24, 0), behavior: reduce ? "auto" : "smooth" });
    } else {
      target.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    }
  }, [hasCited, citedPage, chunks]);

  if (chunks.length === 0) {
    return <p className="text-mute">No text was extracted from this document.</p>;
  }

  return (
    <div ref={containerRef} className={`relative ${contained ? "max-h-[70dvh] overflow-y-auto pr-2" : ""}`}>
      <div className="space-y-5">
        {groups.map((group, index) => {
          const cited = group.page !== null && group.page === citedPage;
          return (
            <section
              key={`${group.page ?? "none"}-${index}`}
              data-cited={cited}
              className={`border-l-4 py-1 pl-4 ${cited ? "border-marker bg-marker-soft" : "border-rule"}`}
              aria-label={group.page !== null ? `Page ${group.page}` : "Passages"}
            >
              {group.page !== null && (
                <h3 className="mb-1 font-sans text-sm font-semibold">
                  <span className={cited ? "hl" : ""}>Page {group.page}</span>
                  {cited && <span className="ml-2 font-normal text-mute">cited in your answer</span>}
                </h3>
              )}
              <div className="space-y-3 font-serif text-[1.0625rem] leading-[1.7]">
                {group.chunks.map((chunk) => (
                  <p key={chunk.chunkIndex} className="whitespace-pre-line break-words">
                    {chunk.content}
                  </p>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
