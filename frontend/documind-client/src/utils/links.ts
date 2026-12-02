import type { SourceDto } from "../types";

/** Where a citation leads: the document preview, at the cited page when there is one. */
export function sourceHref(source: Pick<SourceDto, "documentId" | "pageNumber">): string {
  const page = source.pageNumber != null ? `?page=${source.pageNumber}` : "";
  return `/documents/${source.documentId}${page}`;
}
