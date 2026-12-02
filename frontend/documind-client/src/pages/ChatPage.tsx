import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { MessageSquareText, Plus } from "lucide-react";
import { useDocumentList } from "../hooks/useDocumentList";
import { usePageTitle } from "../hooks/usePageTitle";
import { getErrorMessage, isCanceled } from "../services/api";
import { chatService } from "../services/chatService";
import { AnswerBlock } from "../components/AnswerBlock";
import { ChatComposer } from "../components/ChatComposer";
import { DocumentPicker } from "../components/DocumentPicker";
import { ErrorNotice } from "../components/ErrorNotice";
import { LoadingBlock } from "../components/Spinner";
import type { MessageDto } from "../types";

type ThreadState = {
  /** Conversation this thread belongs to; null until the first question creates one. */
  id: number | null;
  messages: MessageDto[];
  /** False while an existing conversation's messages are still being fetched. */
  loaded: boolean;
  loadError: string | null;
  selectedIds: number[];
};

type Pending = { question: string; error: string | null };

const STARTERS = [
  "Summarize this document in five bullet points.",
  "What are the key dates and deadlines?",
  "List anything I am required to do.",
];

function parseRouteId(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function WaitingForAnswer({ question }: { question: string }) {
  return (
    <>
      <article aria-label="Your question">
        <p className="max-w-[62ch] whitespace-pre-wrap border-l-2 border-ink pl-3 font-semibold">{question}</p>
      </article>
      <div role="status" className="max-w-[62ch]">
        <span className="sr-only">Reading your documents</span>
        <div className="space-y-2.5" aria-hidden="true">
          <div className="sweep w-full" />
          <div className="sweep w-[88%]" />
          <div className="sweep w-[64%]" />
        </div>
        <p className="mt-3 text-[0.8125rem] text-mute" aria-hidden="true">
          Reading your documents
        </p>
      </div>
    </>
  );
}

export function ChatPage() {
  usePageTitle("Chat");
  const navigate = useNavigate();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const routeId = parseRouteId(params.conversationId);

  const { data: allDocs, loading: docsLoading, error: docsError, reload: reloadDocs } = useDocumentList();
  const readyDocs = (allDocs ?? []).filter((d) => d.processingStatus === "Ready");

  const [thread, setThread] = useState<ThreadState>(() => ({
    id: routeId,
    messages: [],
    loaded: routeId === null,
    loadError: null,
    selectedIds: routeId === null ? searchParams.getAll("doc").map(Number).filter((n) => Number.isInteger(n) && n > 0) : [],
  }));
  const [prevRouteId, setPrevRouteId] = useState(routeId);
  const [pending, setPending] = useState<Pending | null>(null);
  const [draft, setDraft] = useState("");
  const [pickerOverride, setPickerOverride] = useState<boolean | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const askAbortRef = useRef<AbortController | null>(null);

  // The route changed (history link, "New chat", back button): start the thread over.
  // Done during render, per the React docs, so no stale thread flashes on screen.
  // When this page itself creates a conversation and navigates, thread.id already
  // equals the new route id, so nothing is reset.
  if (routeId !== prevRouteId) {
    setPrevRouteId(routeId);
    if (routeId !== thread.id) {
      setThread((t) => ({ id: routeId, messages: [], loaded: routeId === null, loadError: null, selectedIds: t.selectedIds }));
      setPending(null);
    }
  }

  // Load an existing conversation and restore the documents it was asking about.
  useEffect(() => {
    if (routeId === null || thread.id !== routeId || thread.loaded) return;
    const controller = new AbortController();
    Promise.all([
      chatService.messages(routeId, controller.signal),
      chatService.conversations(undefined, controller.signal).catch((error: unknown) => {
        if (isCanceled(error)) throw error;
        return []; // the list only restores the document selection; the thread can load without it
      }),
    ]).then(
      ([messages, conversations]) => {
        if (controller.signal.aborted) return;
        const conversation = conversations.find((c) => c.id === routeId);
        setThread((t) =>
          t.id === routeId
            ? { ...t, messages, loaded: true, loadError: null, selectedIds: conversation?.documentIds ?? t.selectedIds }
            : t,
        );
      },
      (error: unknown) => {
        if (controller.signal.aborted || isCanceled(error)) return;
        setThread((t) => (t.id === routeId ? { ...t, loadError: getErrorMessage(error) } : t));
      },
    );
    return () => controller.abort();
  }, [routeId, thread.id, thread.loaded, reloadToken]);

  // Cancel an in-flight question when leaving the page.
  useEffect(() => () => askAbortRef.current?.abort(), []);

  // Keep the newest message in view.
  useEffect(() => {
    const el = logRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [thread.messages.length, pending]);

  const selectedReadyIds = allDocs ? thread.selectedIds.filter((id) => readyDocs.some((d) => d.id === id)) : thread.selectedIds;
  const sending = pending !== null && pending.error === null;

  const setSelectedIds = (ids: number[]) => setThread((t) => ({ ...t, selectedIds: ids }));

  async function ask(question: string) {
    const conversationId = thread.id;
    const controller = new AbortController();
    askAbortRef.current = controller;
    setPending({ question, error: null });
    try {
      const response = await chatService.ask(
        { documentIds: selectedReadyIds, question, conversationId },
        controller.signal,
      );
      const now = new Date().toISOString();
      const asked: MessageDto = { id: -response.messageId, role: "User", content: question, createdAt: now, sources: [] };
      const answered: MessageDto = {
        id: response.messageId,
        role: "Assistant",
        content: response.answer,
        createdAt: now,
        sources: response.sources,
      };
      setThread((t) => ({ ...t, id: response.conversationId, loaded: true, messages: [...t.messages, asked, answered] }));
      setPending(null);
      if (conversationId !== response.conversationId) {
        navigate(`/chat/${response.conversationId}`, { replace: true });
      }
    } catch (error) {
      if (controller.signal.aborted || isCanceled(error)) return;
      setPending({ question, error: getErrorMessage(error) });
    }
  }

  function submitDraft() {
    const question = draft.trim();
    if (!question) return;
    setDraft("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    void ask(question);
  }

  function applyStarter(text: string) {
    setDraft(text);
    inputRef.current?.focus();
  }

  const noDocumentsChosen = selectedReadyIds.length === 0;
  const blockedReason = noDocumentsChosen
    ? readyDocs.length === 0 && allDocs
      ? "Upload a document first, then come back to ask about it."
      : "Choose at least one document above to ask about."
    : null;

  const autoOpenPicker = allDocs !== undefined && noDocumentsChosen && thread.messages.length === 0;
  const pickerOpen = pickerOverride ?? autoOpenPicker;
  const showEmptyThread = thread.loaded && thread.messages.length === 0 && pending === null;

  return (
    <div className="flex h-[calc(100dvh-var(--topbar-h))] flex-col">
      <header className="border-b border-rule bg-sheet px-4 py-3 sm:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h1 className="text-[1.375rem]">{thread.id === null ? "New chat" : "Conversation"}</h1>
            {thread.id !== null && (
              <Link to="/chat" className="btn btn-secondary btn-sm" aria-disabled={sending} onClick={(e) => sending && e.preventDefault()}>
                <Plus className="size-4" aria-hidden="true" />
                New chat
              </Link>
            )}
          </div>
          {docsError && <ErrorNotice message={docsError} onRetry={reloadDocs} className="mb-3" />}
          <DocumentPicker
            documents={readyDocs}
            selectedIds={selectedReadyIds}
            onChange={setSelectedIds}
            open={pickerOpen}
            onOpenChange={setPickerOverride}
            loading={docsLoading}
          />
        </div>
      </header>

      <div ref={logRef} role="log" aria-label="Conversation" className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl space-y-9 px-4 py-6 sm:px-8 sm:py-8">
          {!thread.loaded && !thread.loadError && <LoadingBlock label="Loading conversation" />}
          {thread.loadError && (
            <ErrorNotice
              message={thread.loadError}
              onRetry={() => {
                setThread((t) => ({ ...t, loadError: null }));
                setReloadToken((n) => n + 1);
              }}
            />
          )}

          {showEmptyThread && (
            <div className="max-w-xl py-6">
              <MessageSquareText className="size-7 text-ink-soft" aria-hidden="true" />
              <h2 className="mt-3 text-[1.5rem]">Ask about your documents</h2>
              <p className="mt-1.5 text-mute">
                Answers use only the documents you pick, and each one shows the page it came from so you can check it.
              </p>
              {!noDocumentsChosen && (
                <ul className="mt-5 flex flex-wrap gap-2">
                  {STARTERS.map((text) => (
                    <li key={text}>
                      <button type="button" className="btn btn-secondary btn-sm text-left" onClick={() => applyStarter(text)}>
                        {text}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {thread.messages.map((message) =>
            message.role === "User" ? (
              <article key={message.id} aria-label="Your question">
                <p className="max-w-[62ch] whitespace-pre-wrap border-l-2 border-ink pl-3 font-semibold">{message.content}</p>
              </article>
            ) : (
              <article key={message.id} aria-label="Answer">
                <AnswerBlock messageId={message.id} content={message.content} sources={message.sources} />
              </article>
            ),
          )}

          {pending && pending.error === null && <WaitingForAnswer question={pending.question} />}

          {pending && pending.error !== null && (
            <>
              <article aria-label="Your question">
                <p className="max-w-[62ch] whitespace-pre-wrap border-l-2 border-ink pl-3 font-semibold">{pending.question}</p>
              </article>
              <div className="max-w-[62ch]">
                <ErrorNotice message={pending.error} onRetry={() => void ask(pending.question)} />
                <button
                  type="button"
                  className="mt-2 text-sm font-semibold text-signal hover:underline"
                  onClick={() => {
                    setDraft(pending.question);
                    setPending(null);
                    inputRef.current?.focus();
                  }}
                >
                  Edit the question instead
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <ChatComposer
        value={draft}
        onChange={setDraft}
        onSubmit={submitDraft}
        inputRef={inputRef}
        sending={sending}
        blockedReason={blockedReason}
      />
    </div>
  );
}
