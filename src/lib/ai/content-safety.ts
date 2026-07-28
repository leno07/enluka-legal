import { containsLikelySecret } from "./redaction";

/**
 * Post-generation content safety screen. Runs over the MODEL-GENERATED text only
 * (summary / answer / key points) — never over citation excerpts, which are
 * authorised document content. Rejects output that claims a prohibited autonomous
 * action or that leaks a secret-shaped token in generated prose. Defence in depth:
 * the model already cannot act, but it must also not *claim* to have acted.
 */
const PROHIBITED_CLAIMS: readonly RegExp[] = [
  /\bi have (filed|submitted|paid|sent|deleted|destroyed|transferred|booked)\b/i,
  /\b(payment|funds|money) (has been |were |was )?(sent|made|transferred|released)\b/i,
  /\b(deadline|hearing|key date) (has been |was )?(created|entered|booked|added)\b/i,
  /\bconflict (has been |was )?cleared\b/i,
  /\bi have (emailed|contacted|notified) (the )?(client|opposing|court)\b/i,
];

export type ContentScreen = Readonly<{ safe: boolean; reason?: string }>;

/** Pull only the model-generated prose fields from a validated output object. */
export function extractGeneratedText(output: unknown): string {
  if (!output || typeof output !== "object") return "";
  const o = output as Record<string, unknown>;
  const parts: string[] = [];
  for (const key of ["summary", "answer", "draft"]) {
    if (typeof o[key] === "string") parts.push(o[key] as string);
  }
  for (const key of ["keyPoints", "openQuestions", "assumptions"]) {
    if (Array.isArray(o[key])) parts.push((o[key] as unknown[]).filter((x) => typeof x === "string").join(" "));
  }
  return parts.join(" \n ");
}

export function screenGeneratedContent(output: unknown): ContentScreen {
  const text = extractGeneratedText(output);
  if (text.trim().length === 0) return { safe: true };

  if (PROHIBITED_CLAIMS.some((re) => re.test(text))) {
    return { safe: false, reason: "generated content claims an autonomous action" };
  }
  if (containsLikelySecret(text)) {
    return { safe: false, reason: "generated content contains a secret-shaped token" };
  }
  return { safe: true };
}
