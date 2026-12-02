import { useCallback } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ChevronLeft, MessageSquareText, X } from "lucide-react";
import { useAsync } from "../hooks/useAsync";
import { useObjectUrl } from "../hooks/useObjectUrl";
import { usePageTitle } from "../hooks/usePageTitle";
import { documentService } from "../services/documentService";
import { DocGlyph } from "../components/DocGlyph";
import { ErrorNotice } from "../components/ErrorNotice";
import { LoadingBlock } from "../components/Spinner";
import { Meta } from "../components/Meta";
import { PageContainer } from "../components/Page";
import { PassageList } from "../components/PassageList";
import { StatusBadge } from "../components/StatusBadge";
import { formatBytes, formatDate, plural } from "../utils/format";

export function DocumentPreviewPage() {
  const params = useParams();
  const docId = Number(params.id);
  const validId = Number.isInteger(docId) && docId > 0;
  const [searchParams, setSearchParams] = useSearchParams();
  const rawPage = parseInt(searchParams.get("page") ?? "", 10);
  const citedPage = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : null;

  const docFetcher = useCallback(
    async (signal: AbortSignal) => (validId ? documentService.get(docId, signal) : null),
    [docId, validId],
  );
  const { data: doc, error: docError, loading: docLoading, reload } = useAsync(docFetcher);
  usePageTitle(doc?.fileName ?? "Document");

  const ready = doc?.processingStatus === "Ready";
  const isPdf = doc?.fileType === "pdf";

  const textFetcher = useCallback(
    async (signal: AbortSignal) => (ready ? documentService.text(docId, signal) : null),
    [docId, ready],
  );
  const { data: text, error: textError, loading: textLoading, reload: reloadText } = useAsync(textFetcher);

  const fileFetcher = useCallback(
    async (signal: AbortSignal) => (ready && isPdf ? documentService.file(docId, signal) : null),
    [docId, ready, isPdf],
  );
  const { data: blob, error: fileError, loading: fileLoading } = useAsync(fileFetcher);
  const pdfUrl = useObjectUrl(blob);

  if (!validId) {
    return (
      <PageContainer>
        <ErrorNotice message="That document link isn't valid. Open the document from your library." />
      </PageContainer>
    );
  }

  const showPdf = isPdf && pdfUrl !== null && !fileError;
  const chunks = text?.chunks ?? [];

  return (
    <PageContainer className="max-w-6xl">
      <Link to="/documents" className="-ml-1 mb-4 inline-flex items-center gap-1 text-sm font-semibold text-signal hover:underline">
        <ChevronLeft className="size-4" aria-hidden="true" />
        Back to documents
      </Link>

      {docLoading && !doc && <LoadingBlock label="Loading document" />}
      {docError && <ErrorNotice message={docError} onRetry={reload} />}

      {doc && (
        <>
          <header className="mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
            <div className="flex min-w-0 items-start gap-4">
              <DocGlyph fileType={doc.fileType} />
              <div className="min-w-0">
                <h1 className="break-words text-[1.5rem] sm:text-[1.75rem]">{doc.fileName}</h1>
                <Meta
                  className="mt-1"
                  items={[
                    formatBytes(doc.sizeBytes),
                    doc.pageCount != null && plural(doc.pageCount, "page"),
                    ready && plural(doc.chunkCount, "passage"),
                    `Added ${formatDate(doc.uploadedAt)}`,
                  ]}
                />
                <div className="mt-2">
                  <StatusBadge status={doc.processingStatus} />
                </div>
              </div>
            </div>
            {ready && (
              <Link to={`/chat?doc=${doc.id}`} className="btn btn-primary">
                <MessageSquareText className="size-4" aria-hidden="true" />
                Ask about this document
              </Link>
            )}
          </header>

          {citedPage !== null && (
            <div role="status" className="mb-6 flex items-center justify-between gap-4 border-l-4 border-marker bg-marker-soft px-4 py-3">
              <p>
                <span className="hl font-semibold">Page {citedPage}</span> is the page your answer cited.
              </p>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSearchParams({}, { replace: true })}
              >
                <X className="size-4" aria-hidden="true" />
                Clear
              </button>
            </div>
          )}

          {doc.processingStatus === "Failed" && (
            <ErrorNotice message={`${doc.processingError ?? "DocuMind couldn't read this file."} Delete it from your library and upload a fresh copy.`} />
          )}

          {(doc.processingStatus === "Pending" || doc.processingStatus === "Processing") && (
            <p role="status" className="text-mute">
              DocuMind is still reading this document. Check back in a moment.
            </p>
          )}

          {ready && (
            <>
              {isPdf && fileLoading && !blob && <LoadingBlock label="Loading the original file" />}
              {isPdf && fileError && (
                <p className="mb-4 border-l-4 border-rule-strong bg-sheet px-4 py-3 text-mute" role="status">
                  The original PDF couldn&apos;t be displayed ({fileError}). The extracted text is shown instead.
                </p>
              )}
              {textError && <ErrorNotice message={textError} onRetry={reloadText} className="mb-4" />}

              <div className={showPdf ? "grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" : "max-w-3xl"}>
                {showPdf && pdfUrl && (
                  <div className="min-w-0">
                    <iframe
                      key={`${pdfUrl}-${citedPage ?? 0}`}
                      title={`${doc.fileName}${citedPage ? `, page ${citedPage}` : ""}`}
                      src={`${pdfUrl}#page=${citedPage ?? 1}`}
                      className="h-[70dvh] w-full border border-rule-strong bg-sheet"
                    />
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="mb-3 text-xl">Extracted text</h2>
                  {textLoading && !text ? <LoadingBlock label="Loading text" /> : <PassageList chunks={chunks} citedPage={citedPage} contained={showPdf} />}
                </div>
              </div>
            </>
          )}
        </>
      )}
    </PageContainer>
  );
}
