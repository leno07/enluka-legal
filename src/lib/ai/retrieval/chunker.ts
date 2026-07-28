/**
 * Deterministic text chunker for the retrieval index. Splits extracted document
 * text into overlapping, bounded chunks with stable locators. Prefers paragraph
 * and sentence boundaries so a chunk (and therefore a citation) is human-legible.
 * Pure and dependency-free.
 */
export type TextChunk = Readonly<{
  ordinal: number;
  locator: string;
  text: string;
  tokenEstimate: number;
}>;

export type ChunkOptions = Readonly<{
  maxChars?: number;
  overlapChars?: number;
}>;

const DEFAULT_MAX = 1200;
const DEFAULT_OVERLAP = 150;

/** Rough token estimate (~4 characters per token). Never used for billing. */
export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function chunkText(raw: string, options: ChunkOptions = {}): TextChunk[] {
  const maxChars = Math.max(200, options.maxChars ?? DEFAULT_MAX);
  const overlap = Math.max(0, Math.min(options.overlapChars ?? DEFAULT_OVERLAP, Math.floor(maxChars / 2)));
  const text = raw.replace(/\r\n/g, "\n").trim();
  if (text.length === 0) return [];

  // Split into paragraphs, then greedily pack into chunks under maxChars.
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const packed: string[] = [];
  let current = "";
  for (const para of paragraphs) {
    if (para.length > maxChars) {
      if (current) {
        packed.push(current);
        current = "";
      }
      packed.push(...hardSplit(para, maxChars, overlap));
      continue;
    }
    if (current.length + para.length + 2 > maxChars) {
      if (current) packed.push(current);
      current = para;
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }
  }
  if (current) packed.push(current);

  return packed.map((chunkTextValue, i) => ({
    ordinal: i,
    locator: `chunk-${i + 1}`,
    text: chunkTextValue,
    tokenEstimate: estimateTokens(chunkTextValue),
  }));
}

/** Split an oversized paragraph into overlapping windows at sentence-ish breaks. */
function hardSplit(para: string, maxChars: number, overlap: number): string[] {
  const out: string[] = [];
  let start = 0;
  while (start < para.length) {
    let end = Math.min(start + maxChars, para.length);
    if (end < para.length) {
      const window = para.slice(start, end);
      const lastBreak = Math.max(window.lastIndexOf(". "), window.lastIndexOf("\n"));
      if (lastBreak > maxChars * 0.5) end = start + lastBreak + 1;
    }
    out.push(para.slice(start, end).trim());
    if (end >= para.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return out.filter(Boolean);
}
