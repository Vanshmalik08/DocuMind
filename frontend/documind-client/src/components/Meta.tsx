import type { ReactNode } from "react";

type MetaProps = {
  items: Array<ReactNode | null | false | undefined>;
  className?: string;
};

/** A row of small facts about something ("PDF", "2.1 MB", "12 pages"). Spacing separates them; no punctuation needed. */
export function Meta({ items, className = "" }: MetaProps) {
  const visible = items.filter((item) => item !== null && item !== undefined && item !== false && item !== "");
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-0.5 text-[0.8125rem] text-mute ${className}`}>
      {visible.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}
