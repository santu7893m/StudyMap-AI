import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, FileText, Loader2, X } from "lucide-react";
import { extractPdfText } from "@/lib/pdf-extract";
import { toast } from "sonner";

export function PdfDropzone({ onText }: { onText: (text: string, filename: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [filename, setFilename] = useState<string | null>(null);

  const onDrop = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;
      setBusy(true);
      try {
        const text = await extractPdfText(file);
        if (!text) throw new Error("No text extracted");
        setFilename(file.name);
        onText(text, file.name);
        toast.success(`Extracted text from ${file.name}`);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Failed to read PDF");
      } finally {
        setBusy(false);
      }
    },
    [onText],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    multiple: false,
  });

  if (filename) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-success/40 bg-success/10 px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <FileText className="h-5 w-5 text-success shrink-0" />
          <span className="truncate text-sm">{filename}</span>
        </div>
        <button
          type="button"
          aria-label="Remove file"
          onClick={() => {
            setFilename(null);
            onText("", "");
          }}
          className="rounded p-1 hover:bg-surface"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      {...getRootProps()}
      className={`rounded-xl border-2 border-dashed px-6 py-8 text-center cursor-pointer transition ${
        isDragActive
          ? "border-primary bg-primary/5"
          : "border-border hover:border-primary/50 hover:bg-surface/30"
      }`}
    >
      <input {...getInputProps()} />
      {busy ? (
        <Loader2 className="h-7 w-7 mx-auto animate-spin text-primary" />
      ) : (
        <Upload className="h-7 w-7 mx-auto text-muted-foreground" />
      )}
      <p className="mt-3 text-sm font-medium">
        {busy ? "Reading PDF..." : "Drop PDF here, or click to browse"}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">Up to 30 pages will be extracted</p>
    </div>
  );
}
