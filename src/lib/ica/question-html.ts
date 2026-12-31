import DOMPurify from "dompurify";

/**
 * `GET /questions/<id>/images/<imageId>` (rota do Play) é pública no backend, então basta
 * apontar para `/api/...` — o rewrite do Next encaminha ao backend. `<img>` não envia Bearer.
 */
export function isDataImageUrl(src: string | null | undefined) {
  return /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(src?.trim() ?? "");
}

export function resolveQuestionAssetUrl(src: string | null | undefined): string | null {
  const value = src?.trim();
  if (!value) return null;
  if (isDataImageUrl(value)) return value;
  if (value.startsWith("/api/questions/")) return value;
  if (value.startsWith("/questions/")) return `/api${value}`;
  if (/^https:\/\//i.test(value)) return value;
  return null;
}

const ALLOWED_TEXT_ALIGN = new Set(["left", "center", "right", "justify"]);

/** Mantém só text-align permitido. Qualquer outra propriedade some. */
export function allowedTextAlignStyle(style: string | null | undefined): string | null {
  if (!style) return null;
  for (const part of style.split(";")) {
    const [rawName, ...rest] = part.split(":");
    if (!rawName || rest.length === 0) continue;
    if (rawName.trim().toLowerCase() !== "text-align") continue;
    const value = rest.join(":").trim().toLowerCase();
    if (ALLOWED_TEXT_ALIGN.has(value)) return `text-align: ${value}`;
  }
  return null;
}

let hooksInstalled = false;

function installHooks() {
  if (hooksInstalled) return;
  hooksInstalled = true;
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (!(node instanceof Element)) return;
    const align = allowedTextAlignStyle(node.getAttribute("style"));
    if (align) node.setAttribute("style", align);
    else node.removeAttribute("style");
    const classes = (node.getAttribute("class") ?? "").split(/\s+/).filter(Boolean);
    if (classes.includes("verso")) node.setAttribute("class", "verso");
    else node.removeAttribute("class");
    node.removeAttribute("align");
    node.removeAttribute("onclick");
    if (node.tagName === "IMG") {
      const resolved = resolveQuestionAssetUrl(node.getAttribute("src"));
      if (!resolved) {
        node.remove();
        return;
      }
      node.setAttribute("src", resolved);
      node.setAttribute("loading", "lazy");
      if (!node.getAttribute("alt")) node.setAttribute("alt", "Imagem da questão");
    }
    if (node.tagName === "A") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
}

/** `null` quando não há HTML ou não há DOM (SSR) — quem chama mostra o texto simples. */
export function sanitizeQuestionHtml(html: string | null | undefined): string | null {
  if (!html?.trim()) return null;
  if (typeof window === "undefined" || !DOMPurify.isSupported) return null;
  installHooks();
  const clean = DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select", "iframe", "object", "embed"],
    ALLOW_DATA_ATTR: false,
  });
  return clean.trim() ? clean : null;
}

export function htmlToPlainText(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h\d)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** HTML salvo (`/questions/...`) vira URL que o `<img>` consegue carregar (`/api/questions/...`). */
export function editorHtmlFromStored(html: string | null | undefined) {
  return (html ?? "").replace(/src=(["'])\/questions\//gi, "src=$1/api/questions/");
}

/**
 * Tira o prefixo `/api` antes de gravar, no mesmo formato do Afirme Play.
 * Não reescreve `<div>` antigo: abrir e salvar sem mexer no alinhamento preserva o HTML.
 */
export function toStoredQuestionHtml(html: string | null | undefined) {
  return (html ?? "").replace(/src=(["'])\/api\/questions\//gi, "src=$1/questions/");
}

/** `src` das imagens do HTML, na ordem do enunciado. Não depende de `window` para o formulário hidratar igual. */
export function extractImageSources(html: string | null | undefined): string[] {
  if (!html) return [];
  const sources: string[] = [];
  const pattern = /<img\b[^>]*?\ssrc=["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html))) {
    const src = match[1] ?? "";
    if (resolveQuestionAssetUrl(src)) sources.push(src);
  }
  return sources;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** HTML simples: um `<p>` por linha + imagens (data-URL nova ou `/questions/...` já salva). */
export function buildQuestionHtml(text: string, imageSources: string[] = [], altText = "Imagem da questão") {
  const paragraphs = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHtml(line)}</p>`);
  const images = imageSources.map((src) => `<p><img src="${escapeHtml(src)}" alt="${escapeHtml(altText)}" /></p>`);
  return [...paragraphs, ...images].join("");
}
