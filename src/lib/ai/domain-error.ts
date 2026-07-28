/**
 * Stable, machine-readable AI error codes. Messages are safe for surfacing to a
 * user; they never contain provider detail, prompts or confidential content.
 */
export type AiErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_INPUT"
  | "INVALID_OUTPUT"
  | "POLICY_DENIED"
  | "BUDGET_EXCEEDED"
  | "CITATION_REJECTED"
  | "DEPENDENCY_UNAVAILABLE"
  | "PROVIDER_FAILURE"
  | "KILL_SWITCH"
  | "FEATURE_DISABLED";

export type AiError = Readonly<{
  code: AiErrorCode;
  message: string;
  retryable: boolean;
  /** Sanitised, non-confidential diagnostic hints only (e.g. { category: "TIMEOUT" }). */
  details?: Readonly<Record<string, string>>;
}>;

export const aiError = (
  code: AiErrorCode,
  message: string,
  retryable = false,
  details?: Readonly<Record<string, string>>,
): AiError => ({ code, message, retryable, details });

/** Map an AI error code to an HTTP status for route handlers. */
export function aiErrorStatus(code: AiErrorCode): number {
  switch (code) {
    case "UNAUTHENTICATED":
      return 401;
    case "FORBIDDEN":
    case "POLICY_DENIED":
    case "CITATION_REJECTED":
    case "KILL_SWITCH":
    case "FEATURE_DISABLED":
      return 403;
    case "NOT_FOUND":
      return 404;
    case "CONFLICT":
      return 409;
    case "INVALID_INPUT":
      return 400;
    case "BUDGET_EXCEEDED":
      return 422;
    case "DEPENDENCY_UNAVAILABLE":
      return 503;
    case "INVALID_OUTPUT":
    case "PROVIDER_FAILURE":
    default:
      return 502;
  }
}
