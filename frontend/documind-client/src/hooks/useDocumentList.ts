import { useCallback } from "react";
import { documentService } from "../services/documentService";
import { useAsync } from "./useAsync";

/** Documents for the signed-in user, optionally filtered by a (already debounced) search term. */
export function useDocumentList(search?: string) {
  const fetcher = useCallback((signal: AbortSignal) => documentService.list(search, signal), [search]);
  return useAsync(fetcher);
}
