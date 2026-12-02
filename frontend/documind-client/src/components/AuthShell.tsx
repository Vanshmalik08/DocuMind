import { useState, type ReactNode } from "react";
import { Logo } from "./Logo";
import { AnswerText } from "./AnswerText";
import { SourceStub } from "./SourceStub";
import type { SourceDto } from "../types";

const EXAMPLE_SOURCE: SourceDto = {
  documentId: 0,
  documentName: "HR_Policy.pdf",
  pageNumber: 4,
  snippet: "Full-time employees are entitled to 20 days of paid annual leave in each leave year, in addition to public holidays.",
};

/** A small, clearly labelled illustration of what an answer looks like. Not real data. */
function ExampleAnswer() {
  const [active, setActive] = useState<number | null>(null);
  return (
    <figure className="mt-10 max-w-md" aria-label="Example of an answer with its source">
      <p className="border-l-2 border-ink pl-3 font-semibold">What is the annual leave allowance?</p>
      <div className="mt-4">
        <AnswerText
          text="Full-time employees get 20 days of paid annual leave each year, on top of public holidays [1]."
          messageId={0}
          sourceCount={1}
          activeIndex={active}
          onActiveChange={setActive}
          onMarkerClick={() => undefined}
        />
      </div>
      <div className="mt-4 max-w-[18rem]">
        <SourceStub source={EXAMPLE_SOURCE} index={1} active={active === 1} onActiveChange={(on) => setActive(on ? 1 : null)} linkable={false} />
      </div>
      <figcaption className="mt-3 text-[0.8125rem] text-mute">Example. Your answers come from the documents you upload.</figcaption>
    </figure>
  );
}

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-dvh md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section className="hidden border-r border-rule bg-sheet px-10 py-12 md:flex md:flex-col lg:px-16">
        <Logo />
        <div className="my-auto py-12">
          <h2 className="max-w-md text-[2.25rem] leading-[1.12]">Answers that point to the page they came from.</h2>
          <p className="mt-4 max-w-md text-mute">
            Upload your policies, contracts or notes, ask a question in plain language, and check every answer against the source.
          </p>
          <ExampleAnswer />
        </div>
      </section>

      <main id="main" className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <Logo className="mb-8 md:hidden" />
          <h1 className="text-[1.75rem]">{title}</h1>
          <p className="mb-6 mt-1 text-mute">{subtitle}</p>
          {children}
          <p className="mt-6 text-sm text-mute">{footer}</p>
        </div>
      </main>
    </div>
  );
}
