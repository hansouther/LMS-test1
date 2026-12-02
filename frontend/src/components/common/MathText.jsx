import { useMemo } from "react";
import katex from "katex";
import { fileUrl } from "@/lib/media";
import { cn } from "@/lib/utils";
import { Maximize2 } from "lucide-react";
import { useLightbox } from "@/components/common/ImageZoom";

const DELIMS = [
  ["$$", "$$", true],
  ["\\[", "\\]", true],
  ["\\(", "\\)", false],
  ["$", "$", false],
];

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function findClose(src, close, from) {
  let i = from;
  while ((i = src.indexOf(close, i)) !== -1) {
    if (src[i - 1] !== "\\" || close.startsWith("\\")) return i;
    i += 1;
  }
  return -1;
}

export function renderMath(src) {
  let out = "";
  let buf = "";
  let i = 0;
  while (i < src.length) {
    if (src[i] === "\\" && src[i + 1] === "$") { buf += "$"; i += 2; continue; }
    const d = DELIMS.find(([open]) => src.startsWith(open, i));
    const end = d ? findClose(src, d[1], i + d[0].length) : -1;
    if (d && end > i + d[0].length) {
      const tex = src.slice(i + d[0].length, end);
      out += esc(buf); buf = "";
      out += katex.renderToString(tex, { displayMode: d[2], throwOnError: false, strict: "ignore", trust: false, output: "htmlAndMathml" });
      i = end + d[1].length;
      continue;
    }
    buf += src[i]; i += 1;
  }
  return out + esc(buf);
}

export default function MathText({ text, as: Tag = "span", className = "", ...rest }) {
  const html = useMemo(() => renderMath(String(text ?? "")), [text]);
  return <Tag className={`math-text whitespace-pre-wrap break-words ${className}`} dangerouslySetInnerHTML={{ __html: html }} {...rest} />;
}

function ZoomHint() {
  return <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-7 w-7 rounded-full bg-[#0A1128]/70 text-white flex items-center justify-center"><Maximize2 className="h-3.5 w-3.5" /></span>;
}

export function QuestionImage({ src, className = "", testid, alt = "Gambar soal" }) {
  const { open, node } = useLightbox();
  if (!src) return null;
  const url = fileUrl(src);
  return (
    <>
      <span role="button" tabIndex={0} onClick={open(url, alt)} onKeyDown={(e) => e.key === "Enter" && open(url, alt)(e)}
        className="relative inline-block max-w-full cursor-zoom-in align-top" title="Ketuk untuk memperbesar" data-testid={testid ? `${testid}-zoom` : undefined}>
        <img src={url} alt={alt} loading="lazy" decoding="async" data-testid={testid}
          className={cn("max-h-80 w-auto max-w-full rounded-lg border border-[#E2E8F0] bg-white object-contain", className)} />
        <ZoomHint />
      </span>
      {node}
    </>
  );
}

export function OptionContent({ o, className = "", imgClass = "max-h-48", testid }) {
  const { open, node } = useLightbox();
  const url = o.image_url ? fileUrl(o.image_url) : "";
  const alt = o.text || "Gambar pilihan jawaban";
  return (
    <span className={`min-w-0 flex flex-col gap-2 ${className}`}>
      {o.text ? <MathText text={o.text} className="break-words" /> : null}
      {url ? (
        <span className="relative inline-block self-start max-w-full">
          <img src={url} alt={alt} loading="lazy" decoding="async" data-testid={testid}
            className={cn("w-auto max-w-full rounded-md border border-[#E2E8F0] bg-white object-contain", imgClass)} />
          <button type="button" onClick={open(url, alt)} aria-label="Perbesar gambar pilihan" title="Perbesar gambar"
            className="absolute bottom-1.5 right-1.5 h-8 w-8 rounded-full bg-[#0A1128]/75 text-white flex items-center justify-center hover:bg-[#0E7490] active:scale-95 transition-transform duration-150"
            data-testid={testid ? `${testid}-zoom` : undefined}>
            <Maximize2 className="h-4 w-4" />
          </button>
        </span>
      ) : null}
      {node}
    </span>
  );
}

export const hasOptionContent = (o) => Boolean((o.text || "").trim() || o.image_url);
