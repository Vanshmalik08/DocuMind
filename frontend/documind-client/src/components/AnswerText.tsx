import type { ReactNode } from "react";

type Block =
  | { type: "p"; text: string }
  | { type: "ul" | "ol"; items: string[] };

type ListState = { ordered: boolean; items: string[] };

/** Small, dependency-free reader for the plain text and light markdown an LLM tends to return. */
function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  const state: { paragraph: string[]; list: ListState | null } = { paragraph: [], list: null };

  const flushParagraph = () => {
    if (state.paragraph.length) {
      blocks.push({ type: "p", text: state.paragraph.join(" ") });
      state.paragraph = [];
    }
  };
  const flushList = () => {
    if (state.list) {
      blocks.push({ type: state.list.ordered ? "ol" : "ul", items: state.list.items });
      state.list = null;
    }
  };

  for (const rawLine of text.replace(/\r\n/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
    const item = bullet ?? numbered;
    if (item) {
      flushParagraph();
      const ordered = numbered !== null;
      if (state.list && state.list.ordered !== ordered) flushList();
      state.list ??= { ordered, items: [] };
      state.list.items.push(item[1]);
      continue;
    }
    flushList();
    state.paragraph.push(line);
  }
  flushParagraph();
  flushList();
  return blocks;
}

type InlineContext = {
  messageId: number;
  sourceCount: number;
  activeIndex: number | null;
  onActiveChange: (index: number | null) => void;
  onMarkerClick: (index: number) => void;
};

function renderInline(text: string, ctx: InlineContext, keyPrefix: string): ReactNode[] {
  const pattern = /\*\*(.+?)\*\*|\[(\d+(?:\s*,\s*\d+)*)\]/g;
  const nodes: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let counter = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const key = `${keyPrefix}-${counter++}`;

    if (match[1] !== undefined) {
      nodes.push(<strong key={key}>{renderInline(match[1], ctx, key)}</strong>);
    } else {
      const numbers = match[2].split(",").map((n) => parseInt(n.trim(), 10));
      const valid = numbers.every((n) => n >= 1 && n <= ctx.sourceCount);
      if (valid) {
        numbers.forEach((n, i) =>
          nodes.push(
            <button
              key={`${key}-${i}`}
              type="button"
              className="cite-marker"
              data-active={ctx.activeIndex === n}
              aria-label={`Show source ${n}`}
              onMouseEnter={() => ctx.onActiveChange(n)}
              onMouseLeave={() => ctx.onActiveChange(null)}
              onFocus={() => ctx.onActiveChange(n)}
              onBlur={() => ctx.onActiveChange(null)}
              onClick={() => ctx.onMarkerClick(n)}
            >
              {n}
            </button>,
          ),
        );
      } else {
        // Not a number we can tie to a source: show it as written.
        nodes.push(match[0]);
      }
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

type AnswerTextProps = InlineContext & { text: string };

export function AnswerText({ text, ...ctx }: AnswerTextProps) {
  const blocks = parseBlocks(text);
  return (
    <div className="space-y-3 font-serif text-[1.0625rem] leading-[1.7] text-ink">
      {blocks.map((block, i) => {
        const key = `b${i}`;
        if (block.type === "p") return <p key={key}>{renderInline(block.text, ctx, key)}</p>;
        const Tag = block.type;
        return (
          <Tag key={key} className={`space-y-1.5 pl-6 ${block.type === "ul" ? "list-disc" : "list-decimal"}`}>
            {block.items.map((item, j) => (
              <li key={`${key}-${j}`}>{renderInline(item, ctx, `${key}-${j}`)}</li>
            ))}
          </Tag>
        );
      })}
    </div>
  );
}
