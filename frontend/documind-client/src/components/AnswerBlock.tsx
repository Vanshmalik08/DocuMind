import { useState } from "react";
import type { SourceDto } from "../types";
import { AnswerText } from "./AnswerText";
import { SourceStub } from "./SourceStub";

type AnswerBlockProps = {
  messageId: number;
  content: string;
  sources: SourceDto[];
};

/**
 * One assistant answer: reading column on the left, its sources as page stubs
 * in the right margin (stacked underneath on small screens). Hovering or
 * focusing an inline [n] marker lights up the matching stub, and the other way round.
 */
export function AnswerBlock({ messageId, content, sources }: AnswerBlockProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const stubId = (n: number) => `source-${messageId}-${n}`;

  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_16.5rem] md:gap-10">
      <div className="min-w-0 max-w-[62ch]">
        <AnswerText
          text={content}
          messageId={messageId}
          sourceCount={sources.length}
          activeIndex={activeIndex}
          onActiveChange={setActiveIndex}
          onMarkerClick={(n) => document.getElementById(stubId(n))?.focus()}
        />
      </div>

      {sources.length > 0 ? (
        <ol aria-label="Sources" className="space-y-3 md:border-l md:border-rule md:pl-6">
          {sources.map((source, i) => (
            <li key={`${source.documentId}-${source.pageNumber ?? "x"}-${i}`}>
              <SourceStub
                id={stubId(i + 1)}
                source={source}
                index={i + 1}
                active={activeIndex === i + 1}
                onActiveChange={(on) => setActiveIndex(on ? i + 1 : null)}
              />
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[0.8125rem] text-mute md:border-l md:border-rule md:pl-6">
          No passage was cited for this answer. Select more documents or rephrase the question to get a sourced answer.
        </p>
      )}
    </div>
  );
}
