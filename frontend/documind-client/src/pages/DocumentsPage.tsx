import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CircleCheck, CircleAlert, FileText, MessageSquareText, Trash2, X } from "lucide-react";
import { useDebounce } from "../hooks/useDebounce";
import { useDocumentList } from "../hooks/useDocumentList";
import { usePageTitle } from "../hooks/usePageTitle";
import { getErrorMessage, isCanceled } from "../services/api";
import { documentService } from "../services/documentService";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DocGlyph } from "../components/DocGlyph";
import { EmptyState } from "../components/EmptyState";
import { ErrorNotice } from "../components/ErrorNotice";
import { LoadingBlock, Spinner } from "../components/Spinner";
import { Meta } from "../components/Meta";
import { PageContainer, PageHeader } from "../components/Page";
import { SearchInput } from "../components/SearchInput";
import { StatusBadge } from "../components/StatusBadge";
import { UploadDropzone } from "../components/UploadDropzone";
import type { DocumentDto } from "../types";
import { formatBytes, formatDate, plural } from "../utils/format";
import { ACCEPTED_EXTENSIONS, MAX_UPLOAD_BYTES } from "../utils/validation";

type UploadItem = {
  key: number;
  name: string;
  phase: "uploading" | "processing" | "done" | "error";
  progress: number;
  message?: string;
};

function validateFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  if (!ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return "Only PDF, DOCX and TXT files are supported. Convert the file and try again.";
  }
  if (file.size === 0) return "This file is empty. Choose a file with content.";
  if (file.size > MAX_UPLOAD_BYTES) return `This file is ${formatBytes(file.size)}. The limit is 10 MB, so choose a smaller file.`;
  return null;
}

export function DocumentsPage() {
  usePageTitle("Documents");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search.trim(), 300);
  const { data: documents, error, loading, reload, mutate } = useDocumentList(debouncedSearch);

  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const nextKey = useRef(1);
  const abortRef = useRef<AbortController | null>(null);

  const [toDelete, setToDelete] = useState<DocumentDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Abort in-flight uploads when leaving the page.
  useEffect(() => {
    abortRef.current = new AbortController();
    return () => abortRef.current?.abort();
  }, []);

  // Pick up documents that finish processing in the background.
  const hasInFlight = documents?.some((d) => d.processingStatus === "Pending" || d.processingStatus === "Processing") ?? false;
  useEffect(() => {
    if (!hasInFlight) return;
    const timer = window.setInterval(reload, 3000);
    return () => window.clearInterval(timer);
  }, [hasInFlight, reload]);

  const patchUpload = useCallback((key: number, patch: Partial<UploadItem>) => {
    setUploads((prev) => prev.map((u) => (u.key === key ? { ...u, ...patch } : u)));
  }, []);

  const handleFiles = useCallback(
    async (files: File[]) => {
      const signal = abortRef.current?.signal;
      setUploading(true);
      setActionError(null);

      const batch: Array<{ item: UploadItem; file: File | null }> = files.map((file) => {
        const problem = validateFile(file);
        return {
          file: problem ? null : file,
          item: {
            key: nextKey.current++,
            name: file.name,
            phase: problem ? "error" : "uploading",
            progress: 0,
            message: problem ?? undefined,
          },
        };
      });
      // A new batch replaces finished entries from the last one.
      setUploads((prev) => [...prev.filter((u) => u.phase === "uploading" || u.phase === "processing"), ...batch.map((b) => b.item)]);

      for (const { item, file } of batch) {
        if (!file) continue;
        try {
          await documentService.upload(
            file,
            (percent) => patchUpload(item.key, { progress: percent, phase: percent >= 100 ? "processing" : "uploading" }),
            signal,
          );
          patchUpload(item.key, { phase: "done", progress: 100 });
          reload();
        } catch (err) {
          if (isCanceled(err)) return;
          patchUpload(item.key, { phase: "error", message: getErrorMessage(err) });
        }
      }
      setUploading(false);
    },
    [patchUpload, reload],
  );

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await documentService.remove(toDelete.id);
      const removedId = toDelete.id;
      mutate((prev) => prev?.filter((d) => d.id !== removedId));
      setToDelete(null);
    } catch (err) {
      setActionError(getErrorMessage(err));
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  const searching = debouncedSearch.length > 0;

  return (
    <PageContainer>
      <PageHeader title="Documents" description="Upload files, then ask questions about them in Chat." />

      <UploadDropzone onFiles={handleFiles} disabled={uploading} />

      <div role="status" aria-live="polite" className="mt-3">
        {uploads.length > 0 && (
          <ul className="space-y-2">
            {uploads.map((u) => (
              <li key={u.key} className="flex items-start gap-3 border border-rule bg-sheet px-4 py-2.5 text-sm">
                <span className="mt-0.5 flex-none">
                  {u.phase === "done" && <CircleCheck className="size-4 text-ok" aria-hidden="true" />}
                  {u.phase === "error" && <CircleAlert className="size-4 text-bad" aria-hidden="true" />}
                  {(u.phase === "uploading" || u.phase === "processing") && <Spinner />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{u.name}</span>
                  {u.phase === "uploading" && (
                    <span className="mt-1 flex items-center gap-3">
                      <span className="h-1.5 flex-1 bg-rule" aria-hidden="true">
                        <span className="block h-full bg-ink transition-[width]" style={{ width: `${u.progress}%` }} />
                      </span>
                      <span className="tabular-nums text-mute">Uploading {u.progress}%</span>
                    </span>
                  )}
                  {u.phase === "processing" && <span className="text-mute">Reading the document and preparing it for questions</span>}
                  {u.phase === "done" && <span className="text-ok">Added to your library</span>}
                  {u.phase === "error" && <span className="text-bad">{u.message}</span>}
                </span>
                {(u.phase === "error" || u.phase === "done") && (
                  <button
                    type="button"
                    className="btn btn-ghost size-8 min-h-0 flex-none p-0"
                    aria-label={`Dismiss ${u.name}`}
                    onClick={() => setUploads((prev) => prev.filter((x) => x.key !== u.key))}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <section className="mt-8" aria-label="Your documents">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl">
            Your documents
            {documents && !searching && <span className="ml-2 font-sans text-sm font-normal text-mute">{documents.length.toLocaleString()}</span>}
          </h2>
          <SearchInput value={search} onChange={setSearch} label="Search documents by file name" placeholder="Search by file name" className="w-full sm:w-72" />
        </div>

        {actionError && <ErrorNotice message={actionError} className="mb-3" />}
        {error && <ErrorNotice message={error} onRetry={reload} className="mb-3" />}
        {loading && !documents && <LoadingBlock label="Loading documents" />}

        {documents && documents.length === 0 && !error && (
          searching ? (
            <EmptyState
              icon={<FileText className="size-7" aria-hidden="true" />}
              title="No documents match that search"
              action={
                <button type="button" className="btn btn-secondary" onClick={() => setSearch("")}>
                  Clear search
                </button>
              }
            >
              Check the spelling, or search for part of the file name.
            </EmptyState>
          ) : (
            <EmptyState icon={<FileText className="size-7" aria-hidden="true" />} title="Your library is empty">
              Drop a file above to add your first document. A short HR policy or a set of study notes works well.
            </EmptyState>
          )
        )}

        {documents && documents.length > 0 && (
          <ul className="divide-y divide-rule border border-rule bg-sheet" aria-busy={loading}>
            {documents.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-start gap-x-4 gap-y-3 px-4 py-4 sm:flex-nowrap">
                <DocGlyph fileType={doc.fileType} />
                <div className="min-w-0 flex-1 basis-[12rem]">
                  <Link to={`/documents/${doc.id}`} className="block break-words font-semibold hover:underline">
                    {doc.fileName}
                  </Link>
                  <Meta
                    className="mt-0.5"
                    items={[
                      formatBytes(doc.sizeBytes),
                      doc.pageCount != null && plural(doc.pageCount, "page"),
                      doc.processingStatus === "Ready" && plural(doc.chunkCount, "passage"),
                      `Added ${formatDate(doc.uploadedAt)}`,
                    ]}
                  />
                  {doc.processingStatus === "Failed" && (
                    <p className="mt-1.5 text-sm text-bad">
                      {doc.processingError ?? "DocuMind couldn't read this file."} Delete it and upload a fresh copy.
                    </p>
                  )}
                </div>
                <div className="flex flex-none flex-wrap items-center gap-2">
                  <StatusBadge status={doc.processingStatus} />
                  {doc.processingStatus === "Ready" && (
                    <Link to={`/chat?doc=${doc.id}`} className="btn btn-secondary btn-sm">
                      <MessageSquareText className="size-4" aria-hidden="true" />
                      Ask
                    </Link>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm size-8 min-h-0 p-0 hover:text-bad"
                    aria-label={`Delete ${doc.fileName}`}
                    onClick={() => setToDelete(doc)}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={toDelete !== null}
        title={toDelete ? `Delete ${toDelete.fileName}?` : "Delete document?"}
        confirmLabel="Delete document"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        This permanently removes the file and the text DocuMind extracted from it. You can't undo this.
      </ConfirmDialog>
    </PageContainer>
  );
}
