import { useId, type FormEvent, type KeyboardEvent, type RefObject } from "react";
import { ArrowUp } from "lucide-react";
import { Spinner } from "./Spinner";

export const MAX_QUESTION_LENGTH = 2000;

type ChatComposerProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  sending: boolean;
  /** Why sending is not possible right now, shown instead of the keyboard hint. */
  blockedReason: string | null;
};

export function ChatComposer({ value, onChange, onSubmit, inputRef, sending, blockedReason }: ChatComposerProps) {
  const hintId = useId();
  const length = value.length;
  const tooLong = length > MAX_QUESTION_LENGTH;
  const canSend = value.trim().length > 0 && !tooLong && !sending && blockedReason === null;

  const resize = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (canSend) onSubmit();
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSend) onSubmit();
  };

  return (
    <form onSubmit={handleSubmit} className="border-t border-rule bg-sheet px-4 py-3 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-end gap-2">
          <label htmlFor={`${hintId}-input`} className="sr-only">
            Your question
          </label>
          <textarea
            id={`${hintId}-input`}
            ref={inputRef}
            rows={1}
            value={value}
            placeholder="Ask a question about your documents"
            className="input max-h-[10.5rem] resize-none leading-6"
            aria-describedby={hintId}
            aria-invalid={tooLong ? true : undefined}
            onChange={(event) => {
              onChange(event.target.value);
              resize(event.target);
            }}
            onKeyDown={handleKeyDown}
          />
          <button type="submit" className="btn btn-primary size-10 flex-none p-0" disabled={!canSend} aria-label="Send question">
            {sending ? <Spinner className="size-5" /> : <ArrowUp className="size-5" aria-hidden="true" />}
          </button>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 text-[0.8125rem] text-mute">
          <span id={hintId}>{blockedReason ?? "Press Enter to send, Shift+Enter for a new line."}</span>
          {(length > 1500 || tooLong) && (
            <span className={`tabular-nums ${tooLong ? "font-semibold text-bad" : ""}`} aria-live="polite">
              {length.toLocaleString()} of {MAX_QUESTION_LENGTH.toLocaleString()}
              {tooLong ? ". Shorten your question." : ""}
            </span>
          )}
        </div>
      </div>
    </form>
  );
}
