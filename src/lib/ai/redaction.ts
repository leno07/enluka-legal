/**
 * Telemetry redaction. AI telemetry must never carry secrets, signed URLs or
 * confidential client text. These helpers scrub known secret shapes and provide
 * a safe telemetry shape that excludes prompt and content entirely.
 */
const SECRET_PATTERNS: readonly RegExp[] = [
  /bearer\s+[a-z0-9._~+/=-]+/gi,
  /https?:\/\/[^\s]+[?&](?:token|signature|sig|x-amz-signature|x-goog-signature)=[^\s&]+/gi,
  /sk-[a-z0-9_-]{12,}/gi,
  /(?:api[_-]?key|secret|password)["'\s:=]+[a-z0-9._~+/=-]{8,}/gi,
];

export type SafeTelemetry = Readonly<{
  task: string;
  firmIdHash: string;
  durationMs: number;
  inputCharacters: number;
  outputCharacters: number;
  status: "SUCCEEDED" | "FAILED";
  errorCategory?: string;
}>;

export function redactSensitiveText(value: string): string {
  return SECRET_PATTERNS.reduce(
    (current, pattern) => current.replace(pattern, "[REDACTED]"),
    value,
  );
}

export function containsLikelySecret(value: string): boolean {
  return SECRET_PATTERNS.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(value);
  });
}
