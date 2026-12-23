"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import {
  QUESTION_IMAGE_ACCEPT,
  QUESTION_IMAGE_DROP_ERROR,
  QUESTION_IMAGE_PASTE_ERROR,
  QuestionImageError,
  clipboardImageFiles,
  isImageFile,
  readQuestionImage,
  readQuestionImageDataUrl,
} from "@/lib/ica/image-file";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface StatementEditorProps {
  id: string;
  value: string;
  onChange: (html: string) => void;
  placeholder: string;
  disabled?: boolean;
  invalid?: boolean;
  maxImages: number;
  onImageError: (message: string) => void;
  onProcessingChange?: (processing: boolean) => void;
}

/** Enunciado editável: a imagem entra no cursor, como no editor do Afirme Play. */
export function StatementEditor({
  id,
  value,
  onChange,
  placeholder,
  disabled,
  invalid,
  maxImages,
  onImageError,
  onProcessingChange,
}: StatementEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const rangeRef = useRef<Range | null>(null);
  const processingRef = useRef(false);
  const [processing, setProcessing] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || document.activeElement === editor) return;
    if (editor.innerHTML !== value) editor.innerHTML = value;
  }, [value]);

  function rememberRange() {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection || selection.rangeCount === 0) return;
    if (!editor.contains(selection.anchorNode)) return;
    rangeRef.current = selection.getRangeAt(0).cloneRange();
  }

  function emit() {
    onChange(editorRef.current?.innerHTML ?? "");
  }

  function setBusy(next: boolean) {
    processingRef.current = next;
    setProcessing(next);
    onProcessingChange?.(next);
  }

  function placeImage(src: string) {
    const editor = editorRef.current;
    if (!editor) return false;
    if (editor.querySelectorAll("img").length >= maxImages) {
      onImageError(`O enunciado aceita até ${maxImages} imagens.`);
      return false;
    }
    const image = document.createElement("img");
    image.src = src;
    image.alt = "Imagem do enunciado";
    editor.focus();
    const selection = window.getSelection();
    const range = rangeRef.current;
    if (selection && range && editor.contains(range.startContainer)) {
      selection.removeAllRanges();
      selection.addRange(range);
      range.deleteContents();
      range.insertNode(image);
      range.setStartAfter(image);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      rangeRef.current = range.cloneRange();
    } else {
      editor.appendChild(image);
    }
    emit();
    return true;
  }

  function insertPlainText(text: string) {
    if (!text) return;
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    const range = rangeRef.current;
    const node = document.createTextNode(text);
    if (selection && range && editor.contains(range.startContainer)) {
      selection.removeAllRanges();
      selection.addRange(range);
      range.deleteContents();
      range.insertNode(node);
      range.setStartAfter(node);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      rangeRef.current = range.cloneRange();
    } else {
      editor.appendChild(node);
    }
    emit();
  }

  function rangeFromPoint(x: number, y: number) {
    const editor = editorRef.current;
    if (!editor) return;
    const doc = document as Document & {
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
      caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    };
    let range: Range | null = null;
    if (doc.caretRangeFromPoint) {
      range = doc.caretRangeFromPoint(x, y);
    } else if (doc.caretPositionFromPoint) {
      const position = doc.caretPositionFromPoint(x, y);
      if (position) {
        range = document.createRange();
        range.setStart(position.offsetNode, position.offset);
        range.collapse(true);
      }
    }
    if (range && editor.contains(range.startContainer)) {
      rangeRef.current = range;
      return;
    }
    rememberRange();
  }

  async function insertFiles(files: File[]) {
    if (!files.length) return;
    if (processingRef.current) {
      onImageError("Aguarde o processamento da imagem.");
      return;
    }
    setBusy(true);
    try {
      for (const file of files) {
        try {
          const inserted = placeImage(await readQuestionImage(file));
          if (!inserted) break;
        } catch (error) {
          onImageError(error instanceof QuestionImageError ? error.message : "Não foi possível anexar a imagem.");
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function insertDataUrls(sources: string[]) {
    if (!sources.length) return;
    if (processingRef.current) {
      onImageError("Aguarde o processamento da imagem.");
      return;
    }
    setBusy(true);
    try {
      for (const source of sources) {
        try {
          const inserted = placeImage(await readQuestionImageDataUrl(source));
          if (!inserted) break;
        } catch (error) {
          onImageError(error instanceof QuestionImageError ? error.message : QUESTION_IMAGE_PASTE_ERROR);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    const data = event.clipboardData;
    const files = clipboardImageFiles(data);
    if (files.length) {
      event.preventDefault();
      rememberRange();
      const text = data.getData("text/plain");
      if (text) insertPlainText(text);
      void insertFiles(files);
      return;
    }

    const html = data.getData("text/html");
    if (!html || !/<img\b/i.test(html)) return;

    event.preventDefault();
    rememberRange();
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const images = Array.from(parsed.querySelectorAll("img"));
    const dataUrls: string[] = [];
    let blocked = false;
    images.forEach((image) => {
      const src = image.getAttribute("src")?.trim() ?? "";
      if (/^data:image\//i.test(src)) dataUrls.push(src);
      else blocked = true;
      image.remove();
    });
    const text = data.getData("text/plain") || parsed.body.textContent || "";
    if (text) insertPlainText(text);
    if (blocked) onImageError(QUESTION_IMAGE_PASTE_ERROR);
    if (dataUrls.length) void insertDataUrls(dataUrls);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    if (processingRef.current) {
      onImageError("Aguarde o processamento da imagem.");
      return;
    }
    rangeFromPoint(event.clientX, event.clientY);
    const files = Array.from(event.dataTransfer.files ?? []);
    const images = files.filter(isImageFile);
    if (!images.length) {
      onImageError(QUESTION_IMAGE_DROP_ERROR);
      return;
    }
    if (images.length !== files.length) onImageError(QUESTION_IMAGE_DROP_ERROR);
    void insertFiles(images);
  }

  const locked = Boolean(disabled || processing);

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <input
          ref={fileRef}
          type="file"
          accept={QUESTION_IMAGE_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void insertFiles([file]);
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9"
          disabled={locked}
          onMouseDown={(event) => {
            event.preventDefault();
            rememberRange();
          }}
          onClick={() => fileRef.current?.click()}
        >
          <ImagePlus className="h-4 w-4" />
          Inserir imagem
        </Button>
      </div>
      <div
        id={id}
        ref={editorRef}
        role="textbox"
        aria-multiline="true"
        aria-invalid={invalid || undefined}
        aria-placeholder={placeholder}
        aria-busy={processing || undefined}
        contentEditable={locked ? "false" : "true"}
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={emit}
        onKeyUp={rememberRange}
        onMouseUp={rememberRange}
        onPaste={handlePaste}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "statement-editor question-html min-h-[140px] w-full rounded-md border bg-background px-3 py-2 text-sm",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          locked && "cursor-not-allowed opacity-60",
          dragging && "border-brand-highlight ring-2 ring-brand-highlight/30",
          invalid && "border-red-500"
        )}
      />
      {processing ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Processando imagem...
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          A imagem entra onde estiver o cursor. PNG, JPG, GIF, WEBP ou HEIC até 15 MB (até {maxImages}). Acima de 1 MB, a
          imagem é reduzida antes de enviar.
        </p>
      )}
    </div>
  );
}
