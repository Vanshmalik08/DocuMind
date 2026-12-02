import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquareText, Trash2 } from "lucide-react";
import { useAsync } from "../hooks/useAsync";
import { useDebounce } from "../hooks/useDebounce";
import { usePageTitle } from "../hooks/usePageTitle";
import { getErrorMessage } from "../services/api";
import { chatService } from "../services/chatService";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyState } from "../components/EmptyState";
import { ErrorNotice } from "../components/ErrorNotice";
import { LoadingBlock } from "../components/Spinner";
import { Meta } from "../components/Meta";
import { PageContainer, PageHeader } from "../components/Page";
import { SearchInput } from "../components/SearchInput";
import type { ConversationDto } from "../types";
import { plural, timeAgo } from "../utils/format";

export function HistoryPage() {
  usePageTitle("History");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search.trim(), 300);
  const fetcher = useCallback((signal: AbortSignal) => chatService.conversations(debouncedSearch, signal), [debouncedSearch]);
  const { data: conversations, error, loading, reload, mutate } = useAsync(fetcher);

  const [toDelete, setToDelete] = useState<ConversationDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await chatService.remove(toDelete.id);
      const removedId = toDelete.id;
      mutate((prev) => prev?.filter((c) => c.id !== removedId));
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
      <PageHeader
        title="History"
        description="Reopen a past conversation to see its answers and sources."
        actions={
          <Link to="/chat" className="btn btn-primary">
            <MessageSquareText className="size-4" aria-hidden="true" />
            New chat
          </Link>
        }
      />

      <SearchInput value={search} onChange={setSearch} label="Search conversations by title" placeholder="Search conversations" className="mb-4 w-full sm:w-80" />

      {actionError && <ErrorNotice message={actionError} className="mb-3" />}
      {error && <ErrorNotice message={error} onRetry={reload} className="mb-3" />}
      {loading && !conversations && <LoadingBlock label="Loading conversations" />}

      {conversations && conversations.length === 0 && !error && (
        searching ? (
          <EmptyState
            icon={<MessageSquareText className="size-7" aria-hidden="true" />}
            title="No conversations match that search"
            action={
              <button type="button" className="btn btn-secondary" onClick={() => setSearch("")}>
                Clear search
              </button>
            }
          >
            Try a word from the conversation title.
          </EmptyState>
        ) : (
          <EmptyState
            icon={<MessageSquareText className="size-7" aria-hidden="true" />}
            title="No conversations yet"
            action={
              <Link to="/chat" className="btn btn-primary">
                Ask your first question
              </Link>
            }
          >
            Conversations you start in Chat are saved here.
          </EmptyState>
        )
      )}

      {conversations && conversations.length > 0 && (
        <ul className="divide-y divide-rule border border-rule bg-sheet" aria-busy={loading}>
          {conversations.map((c) => (
            <li key={c.id} className="flex items-center gap-2 pr-3">
              <Link to={`/chat/${c.id}`} className="block min-w-0 flex-1 px-4 py-3.5 hover:bg-paper">
                <span className="block break-words font-serif text-[1.125rem] leading-snug">{c.title}</span>
                <Meta
                  className="mt-0.5"
                  items={[plural(c.messageCount, "message"), plural(c.documentIds.length, "document"), `Updated ${timeAgo(c.updatedAt)}`]}
                />
              </Link>
              <button
                type="button"
                className="btn btn-ghost btn-sm size-9 min-h-0 flex-none p-0 hover:text-bad"
                aria-label={`Delete conversation ${c.title}`}
                onClick={() => setToDelete(c)}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete this conversation?"
        confirmLabel="Delete conversation"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        {toDelete ? `"${toDelete.title}" and all of its messages will be removed. You can't undo this.` : null}
      </ConfirmDialog>
    </PageContainer>
  );
}
