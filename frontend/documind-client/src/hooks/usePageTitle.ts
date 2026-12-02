import { useEffect } from "react";

export function usePageTitle(title: string): void {
  useEffect(() => {
    const previous = document.title;
    document.title = title ? `${title} - DocuMind` : "DocuMind";
    return () => {
      document.title = previous;
    };
  }, [title]);
}
