"use client";

import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Loader2 } from "lucide-react";
import { previewQuestionPrint } from "@/lib/api/afirme-reading/questions";
import type { QuestionPrintPreviewMode } from "@/lib/api/afirme-reading/types";
import { normalizeApiError } from "@/lib/api/errors";
import { buildPrintPreviewPayload, type QuestionDraft } from "@/components/ica/questions/question-draft";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PREVIEW_DELAY_MS = 500;
const SHEET_WIDTH = "17cm";

interface QuestionPrintPreviewProps {
  draft: QuestionDraft;
  questionId?: string;
}

export function QuestionPrintPreview({ draft, questionId }: QuestionPrintPreviewProps) {
  const [mode, setMode] = useState<QuestionPrintPreviewMode>("student");
  const debouncedDraft = useDebouncedValue(draft, PREVIEW_DELAY_MS);
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(1);
  const [frameHeight, setFrameHeight] = useState(480);
  const [sheetWidthPx, setSheetWidthPx] = useState(0);

  useEffect(() => {
    const payload = buildPrintPreviewPayload(debouncedDraft, mode, questionId);
    if (!payload) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    previewQuestionPrint(payload, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setHtml(result.html);
        setError(null);
      })
      .catch((caught) => {
        if (controller.signal.aborted || axios.isCancel(caught)) return;
        setError(normalizeApiError(caught, "Não foi possível atualizar a prévia.").message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [debouncedDraft, mode, questionId]);

  function measureSheet() {
    const viewport = viewportRef.current;
    const iframe = iframeRef.current;
    const doc = iframe?.contentDocument;
    if (!viewport || !doc) return;
    const sheet = doc.querySelector(".preview-sheet") as HTMLElement | null;
    const width = sheet?.offsetWidth || doc.documentElement.scrollWidth;
    const height = Math.max(doc.body.scrollHeight, doc.documentElement.scrollHeight, 1);
    const available = viewport.clientWidth;
    setSheetWidthPx(width);
    setFrameHeight(height);
    setScale(width > 0 && available > 0 ? Math.min(1, available / width) : 1);
  }

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const observer = new ResizeObserver(() => measureSheet());
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [html]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Modo da folha impressa">
        <Button
          type="button"
          size="sm"
          variant={mode === "student" ? "default" : "outline"}
          aria-pressed={mode === "student"}
          onClick={() => setMode("student")}
        >
          Ver como aluno
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mode === "applicator" ? "default" : "outline"}
          aria-pressed={mode === "applicator"}
          onClick={() => setMode("applicator")}
        >
          Ver como aplicador
        </Button>
      </div>
      <div className="flex min-h-5 items-center gap-2 text-xs text-muted-foreground">
        {loading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            <span>Atualizando prévia…</span>
          </>
        ) : null}
        {error ? <span className="text-red-700">{error}</span> : null}
      </div>
      <div ref={viewportRef} className="w-full overflow-hidden rounded-md border bg-white">
        {html ? (
          <div
            className="overflow-hidden"
            style={{
              width: sheetWidthPx ? sheetWidthPx * scale : "100%",
              height: frameHeight * scale,
            }}
          >
            <iframe
              ref={iframeRef}
              title="Prévia da questão na folha impressa"
              srcDoc={html}
              sandbox="allow-same-origin"
              onLoad={measureSheet}
              className="block border-0 bg-white"
              style={{
                width: SHEET_WIDTH,
                height: frameHeight,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
              }}
            />
          </div>
        ) : (
          <p className={cn("px-3 py-8 text-center text-sm text-muted-foreground")}>
            A prévia da folha aparece quando o enunciado estiver preenchido.
          </p>
        )}
      </div>
    </div>
  );
}
