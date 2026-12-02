import { useId } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, X } from "lucide-react";
import type { DocumentDto } from "../types";
import { formatBytes, plural } from "../utils/format";

export const MAX_SELECTED_DOCUMENTS = 10;

type DocumentPickerProps = {
  /** Ready documents only. */
  documents: DocumentDto[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading?: boolean;
};

/** Choose which documents a question is asked against. A toggle plus removable chips, with the full list in a disclosure panel. */
export function DocumentPicker({ documents, selectedIds, onChange, open, onOpenChange, loading = false }: DocumentPickerProps) {
  const panelId = useId();
  const selectedDocs = documents.filter((d) => selectedIds.includes(d.id));
  const atLimit = selectedIds.length >= MAX_SELECTED_DOCUMENTS;

  const toggle = (id: number) => {
    onChange(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => onOpenChange(!open)}
        >
          {selectedIds.length === 0 ? "Choose documents" : `Documents (${selectedIds.length})`}
          <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
        {selectedDocs.map((doc) => (
          <span
            key={doc.id}
            className="inline-flex max-w-[15rem] items-center gap-1 border border-rule-strong bg-paper py-0.5 pl-2.5 pr-1 text-[0.8125rem]"
          >
            <span className="truncate">{doc.fileName}</span>
            <button
              type="button"
              className="inline-flex size-6 flex-none items-center justify-center text-mute hover:text-ink"
              aria-label={`Remove ${doc.fileName}`}
              onClick={() => toggle(doc.id)}
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </span>
        ))}
      </div>

      <div id={panelId} hidden={!open} className="mt-3 border border-rule bg-sheet">
        {loading && documents.length === 0 ? (
          <p role="status" className="px-4 py-3 text-mute">
            Loading documents
          </p>
        ) : documents.length === 0 ? (
          <p className="px-4 py-3 text-mute">
            No documents are ready yet.{" "}
            <Link to="/documents" className="font-semibold text-signal underline underline-offset-2">
              Upload one
            </Link>{" "}
            to start asking questions.
          </p>
        ) : (
          <>
            <ul className="max-h-60 divide-y divide-rule overflow-y-auto">
              {documents.map((doc) => {
                const checked = selectedIds.includes(doc.id);
                const disabled = !checked && atLimit;
                return (
                  <li key={doc.id}>
                    <label
                      className={`flex items-start gap-3 px-4 py-2.5 ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-paper"}`}
                    >
                      <input
                        type="checkbox"
                        className="mt-1 size-4 accent-ink"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => toggle(doc.id)}
                      />
                      <span className="min-w-0">
                        <span className="block break-words font-semibold">{doc.fileName}</span>
                        <span className="block text-[0.8125rem] text-mute">
                          {doc.fileType.toUpperCase()}, {formatBytes(doc.sizeBytes)}
                          {doc.pageCount != null ? `, ${plural(doc.pageCount, "page")}` : ""}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-center justify-between gap-3 border-t border-rule bg-paper px-4 py-2 text-[0.8125rem] text-mute">
              <span aria-live="polite">
                {selectedIds.length} of {MAX_SELECTED_DOCUMENTS} selected
                {atLimit ? ". Remove one to add another." : ""}
              </span>
              {selectedIds.length > 0 && (
                <button type="button" className="font-semibold text-signal hover:underline" onClick={() => onChange([])}>
                  Clear selection
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
