import type { Role } from "@prisma/client";
import { checkPermission } from "../permissions";

/**
 * Document security helpers (Milestone 2C2A). Reuses the existing RBAC matrix
 * (no parallel permission system), enforces a MIME/extension allow-list, decides
 * safe inline preview vs forced download, and sanitises file names for
 * Content-Disposition (header-injection safe).
 */

/** Extensions permitted for upload. Executable/active content is excluded. */
const ALLOWED_EXTENSIONS = new Set([
  "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx",
  "txt", "rtf", "csv", "md",
  "jpg", "jpeg", "png", "gif", "tiff", "tif", "webp", "heic",
  "eml", "msg",
]);

/** MIME types permitted for upload (checked alongside the extension). */
const ALLOWED_MIME = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain", "text/rtf", "application/rtf", "text/csv", "text/markdown",
  "image/jpeg", "image/png", "image/gif", "image/tiff", "image/webp", "image/heic",
  "message/rfc822", "application/vnd.ms-outlook",
  "application/octet-stream", // some office types report this; still gated by extension
]);

/** MIME types that may be previewed inline safely. Everything else is downloaded. */
const SAFE_INLINE_MIME = new Set([
  "application/pdf",
  "text/plain",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100MB — matches existing limit

export function fileExtension(fileName: string): string {
  const clean = fileName.trim().toLowerCase();
  const dot = clean.lastIndexOf(".");
  return dot >= 0 ? clean.slice(dot + 1) : "";
}

/** Allow-list gate: extension AND MIME must both be acceptable. */
export function isAllowedUpload(fileName: string, mimeType: string): boolean {
  const ext = fileExtension(fileName);
  if (!ALLOWED_EXTENSIONS.has(ext)) return false;
  if (!ALLOWED_MIME.has(mimeType.toLowerCase().trim())) return false;
  return true;
}

export function isSafeInlinePreview(mimeType: string): boolean {
  return SAFE_INLINE_MIME.has(mimeType.toLowerCase().trim());
}

/**
 * A file name safe to place in a Content-Disposition header: control characters,
 * quotes, backslashes and path separators removed (prevents header injection and
 * path traversal). Returns an ASCII-safe fallback and an RFC5987 value.
 */
export function safeContentDisposition(
  fileName: string,
  mode: "inline" | "attachment",
): string {
  const controlChars = new RegExp("[\\u0000-\\u001f\\u007f]", "g");
  const stripped = fileName
    .replace(controlChars, "")
    .replace(/["\\/\r\n]/g, "_")
    .trim()
    .slice(0, 200);
  const ascii = stripped.replace(/[^\x20-\x7e]/g, "_") || "document";
  const encoded = encodeURIComponent(stripped || "document");
  return `${mode}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

/**
 * Server-side storage key. Never derived from a client-supplied path. `now` is
 * injectable for deterministic tests.
 */
export function generateDocumentStorageKey(
  firmId: string,
  matterId: string,
  fileName: string,
  now: () => number = () => Date.now(),
): string {
  const ext = fileExtension(fileName);
  const suffix = ext ? `.${ext}` : "";
  return `${firmId}/${matterId}/${now()}-doc${suffix}`;
}

/** Human-readable file size (en-GB style). */
export function formatBytes(bytes?: number): string {
  if (bytes == null) return "Unknown size";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(1)} ${units[i]}`;
}

export interface DocumentCapabilities {
  canView: boolean;
  canUpload: boolean;
  canDownload: boolean;
  canEditMetadata: boolean;
  canDelete: boolean;
  canManageBundles: boolean;
}

/** Capabilities derived from the existing RBAC matrix — no parallel system. */
export function documentCapabilities(role: Role): DocumentCapabilities {
  const canView = checkPermission(role, "document", "read");
  return {
    canView,
    canUpload: checkPermission(role, "document", "create"),
    canDownload: canView, // download follows read
    canEditMetadata: checkPermission(role, "document", "update"),
    canDelete: checkPermission(role, "document", "delete"),
    canManageBundles: checkPermission(role, "bundle", "update"),
  };
}
