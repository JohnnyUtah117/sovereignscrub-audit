import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

interface HashRowProps {
  label: string;
  value: string;
  ocid: string;
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

export default function HashRow({ label, value, ocid }: HashRowProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = async () => {
    const ok = await writeClipboard(value);
    if (!ok) {
      toast.error("Copy failed. Select the text and copy it manually.");
      return;
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
    toast.success(`${label} copied`);
  };

  return (
    <div data-ocid={ocid} className="space-y-1">
      <p className="label-caps">{label}</p>
      <div className="flex items-start gap-2 rounded-md border bg-background/70 px-3 py-2">
        <code className="hash-text min-w-0 flex-1">{value}</code>
        <button
          type="button"
          data-ocid={`${ocid}.copy_button`}
          onClick={copy}
          aria-label={`Copy ${label}`}
          className="transition-smooth grid size-8 shrink-0 place-items-center rounded-md border border-border bg-secondary text-secondary-foreground hover:bg-secondary/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
        >
          {copied ? (
            <Check className="size-4 text-success" aria-hidden />
          ) : (
            <Copy className="size-4" aria-hidden />
          )}
        </button>
      </div>
    </div>
  );
}
