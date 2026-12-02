import type { FileType } from "../types";

export function DocGlyph({ fileType }: { fileType: FileType }) {
  return (
    <span className="doc-glyph" aria-hidden="true">
      {fileType.toUpperCase()}
    </span>
  );
}
