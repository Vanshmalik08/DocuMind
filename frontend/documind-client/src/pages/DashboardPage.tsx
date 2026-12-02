import { useCallback } from "react";
import { Link } from "react-router-dom";
import { FileText, MessageSquareText } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useAsync } from "../hooks/useAsync";
import { usePageTitle } from "../hooks/usePageTitle";
import { dashboardService } from "../services/dashboardService";
import { DocGlyph } from "../components/DocGlyph";
import { EmptyState } from "../components/EmptyState";
import { ErrorNotice } from "../components/ErrorNotice";
import { LoadingBlock } from "../components/Spinner";
import { Meta } from "../components/Meta";
import { PageContainer, PageHeader } from "../components/Page";
import { StatusBadge } from "../components/StatusBadge";
import type { DashboardStats } from "../types";
import { firstName, formatBytes, plural, timeAgo } from "../utils/format";

function Figure({ value, label, note }: { value: string; label: string; note?: string }) {
  return (
    <div className="bg-sheet px-4 py-4 sm:px-5">
      <dt className="text-[0.8125rem] text-mute">{label}</dt>
      <dd className="mt-1 font-serif text-[2rem] font-medium leading-none tabular-nums">{value}</dd>
      {note && <p className="mt-1.5 text-[0.8125rem] text-mute">{note}</p>}
    </div>
  );
}

const TYPE_SEGMENTS = [
  { key: "pdf", label: "PDF", color: "bg-ink-soft" },
  { key: "docx", label: "DOCX", color: "bg-signal" },
  { key: "txt", label: "TXT", color: "bg-rule-strong" },
] as const;

function TypeBar({ stats }: { stats: DashboardStats }) {
  const total = stats.documentCount;
  if (total === 0) return null;
  const summary = TYPE_SEGMENTS.map((s) => `${stats.documentsByType[s.key]} ${s.label}`).join(", ");
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-[0.8125rem] text-mute">
        <span>Library by file type</span>
        <span>{formatBytes(stats.totalStorageBytes)} stored</span>
      </div>
      <div role="img" aria-label={summary} className="mt-2 flex h-2 overflow-hidden bg-rule">
        {TYPE_SEGMENTS.map((s) => {
          const count = stats.documentsByType[s.key];
          return count > 0 ? <span key={s.key} className={s.color} style={{ width: `${(count / total) * 100}%` }} /> : null;
        })}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem]">
        {TYPE_SEGMENTS.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className={`size-2.5 ${s.color}`} aria-hidden="true" />
            {s.label} <span className="text-mute tabular-nums">{stats.documentsByType[s.key]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SectionHeading({ title, to, linkLabel }: { title: string; to: string; linkLabel: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="text-xl">{title}</h2>
      <Link to={to} className="text-sm font-semibold text-signal underline-offset-2 hover:underline">
        {linkLabel}
      </Link>
    </div>
  );
}

export function DashboardPage() {
  usePageTitle("Dashboard");
  const { user } = useAuth();
  const fetcher = useCallback((signal: AbortSignal) => dashboardService.stats(signal), []);
  const { data: stats, error, loading, reload } = useAsync(fetcher);

  return (
    <PageContainer>
      <PageHeader
        title={user ? `Welcome back, ${firstName(user.fullName)}` : "Dashboard"}
        description="What is in your library and where you left off."
        actions={
          <>
            <Link to="/documents" className="btn btn-primary">
              <FileText className="size-4" aria-hidden="true" />
              Upload a document
            </Link>
            <Link to="/chat" className="btn btn-secondary">
              <MessageSquareText className="size-4" aria-hidden="true" />
              Ask a question
            </Link>
          </>
        }
      />

      {error && <ErrorNotice message={error} onRetry={reload} className="mb-6" />}
      {loading && !stats && <LoadingBlock label="Loading your library" />}

      {stats && (
        <>
          <section aria-label="Library summary">
            <dl className="grid grid-cols-2 gap-px border border-rule bg-rule lg:grid-cols-4">
              <Figure value={stats.documentCount.toLocaleString()} label="Documents" note={`${stats.readyDocumentCount.toLocaleString()} ready to ask`} />
              <Figure value={stats.totalChunks.toLocaleString()} label="Passages indexed" note="Searched for every question" />
              <Figure value={stats.conversationCount.toLocaleString()} label="Conversations" />
              <Figure value={stats.questionCount.toLocaleString()} label="Questions asked" />
            </dl>
            <TypeBar stats={stats} />
          </section>

          <div className="mt-10 grid gap-10 lg:grid-cols-2">
            <section>
              <SectionHeading title="Recent documents" to="/documents" linkLabel="All documents" />
              {stats.recentDocuments.length === 0 ? (
                <EmptyState
                  icon={<FileText className="size-7" aria-hidden="true" />}
                  title="No documents yet"
                  action={
                    <Link to="/documents" className="btn btn-primary">
                      Upload your first document
                    </Link>
                  }
                >
                  Add a PDF, DOCX or TXT file and DocuMind will read it so you can ask questions.
                </EmptyState>
              ) : (
                <ul className="divide-y divide-rule border border-rule bg-sheet">
                  {stats.recentDocuments.map((doc) => (
                    <li key={doc.id} className="flex items-center gap-3 px-4 py-3">
                      <DocGlyph fileType={doc.fileType} />
                      <div className="min-w-0 flex-1">
                        <Link to={`/documents/${doc.id}`} className="block truncate font-semibold hover:underline">
                          {doc.fileName}
                        </Link>
                        <Meta items={[`Added ${timeAgo(doc.uploadedAt)}`, plural(doc.chunkCount, "passage")]} />
                      </div>
                      <StatusBadge status={doc.processingStatus} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <SectionHeading title="Recent conversations" to="/history" linkLabel="All history" />
              {stats.recentConversations.length === 0 ? (
                <EmptyState
                  icon={<MessageSquareText className="size-7" aria-hidden="true" />}
                  title="No conversations yet"
                  action={
                    <Link to="/chat" className="btn btn-primary">
                      Ask your first question
                    </Link>
                  }
                >
                  Pick one or more documents and ask anything. Each answer shows the page it came from.
                </EmptyState>
              ) : (
                <ul className="divide-y divide-rule border border-rule bg-sheet">
                  {stats.recentConversations.map((c) => (
                    <li key={c.id}>
                      <Link to={`/chat/${c.id}`} className="block px-4 py-3 hover:bg-paper">
                        <span className="block truncate font-serif text-[1.0625rem]">{c.title}</span>
                        <Meta items={[plural(c.messageCount, "message"), `Updated ${timeAgo(c.updatedAt)}`]} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </PageContainer>
  );
}
