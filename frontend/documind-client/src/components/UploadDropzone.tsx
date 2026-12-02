import { useRef, useState, type DragEvent } from "react";
import { Upload } from "lucide-react";
import { ACCEPTED_EXTENSIONS } from "../utils/validation";

type UploadDropzoneProps = {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
};

export function UploadDropzone({ onFiles, disabled = false }: UploadDropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    const files = Array.from(event.dataTransfer.files);
    if (files.length) onFiles(files);
  };

  return (
    <label
      data-dragging={dragging}
      className="flex cursor-pointer flex-col items-center gap-1 border-2 border-dashed border-rule-strong bg-sheet px-6 py-8 text-center transition-colors hover:border-ink data-[dragging=true]:border-ink data-[dragging=true]:bg-marker-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal"
      onDragOver={(event) => event.preventDefault()}
      onDragEnter={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        className="sr-only"
        accept={ACCEPTED_EXTENSIONS.join(",")}
        disabled={disabled}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = ""; // lets the same file be chosen again
          if (files.length) onFiles(files);
        }}
      />
      <Upload className="size-6 text-ink-soft" aria-hidden="true" />
      <span className="mt-1 font-semibold">Drop files here, or choose files</span>
      <span className="text-[0.8125rem] text-mute">PDF, DOCX or TXT, up to 10 MB each</span>
    </label>
  );
}
