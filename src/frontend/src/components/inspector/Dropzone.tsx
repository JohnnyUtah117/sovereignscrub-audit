import { ACCEPTED_EXTENSIONS, ACCEPT_ATTRIBUTE } from "@/lib/metadata";
import { cn } from "@/lib/utils";
import { ShieldCheck, Upload } from "lucide-react";
import { useRef, useState } from "react";
import type { DragEvent } from "react";

interface DropzoneProps {
  multiple: boolean;
  busy: boolean;
  onFiles: (files: File[]) => void;
}

export default function Dropzone({ multiple, busy, onFiles }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState(false);

  const onDragOver = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setActive(true);
  };
  const onDragLeave = (e: DragEvent<HTMLButtonElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setActive(false);
    }
  };
  const onDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setActive(false);
    onFiles(Array.from(e.dataTransfer.files));
  };

  return (
    <div>
      <button
        type="button"
        data-ocid="inspector.dropzone"
        data-active={active}
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        onDragEnter={onDragOver}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={cn(
          "dropzone transition-smooth relative grid min-h-56 w-full place-items-center overflow-hidden rounded-lg p-6 text-center",
          "hover:border-accent/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          "disabled:cursor-not-allowed disabled:opacity-70",
        )}
      >
        {busy && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-1/3 animate-scan-line bg-gradient-to-b from-transparent via-accent/25 to-transparent motion-reduce:hidden"
          />
        )}
        <span className="space-y-3">
          <Upload className="mx-auto size-8 text-accent" aria-hidden />
          <span className="block font-display text-lg font-medium">
            {active
              ? "Release to inspect locally"
              : multiple
                ? "Drop files here or click to browse"
                : "Drop a file here or click to browse"}
          </span>
          <span className="block font-mono text-xs text-muted-foreground">
            {ACCEPTED_EXTENSIONS.join("  ")}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-success" aria-hidden />
            Parsed, stripped and hashed in this tab. Nothing is uploaded.
          </span>
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        data-ocid="inspector.upload_button"
        className="sr-only"
        tabIndex={-1}
        aria-label="Choose files to inspect"
        accept={ACCEPT_ATTRIBUTE}
        multiple={multiple}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          onFiles(files);
        }}
      />
    </div>
  );
}
