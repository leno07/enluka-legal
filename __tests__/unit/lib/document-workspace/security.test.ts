import { describe, it, expect } from "vitest";
import {
  isAllowedUpload,
  isSafeInlinePreview,
  safeContentDisposition,
  generateDocumentStorageKey,
  formatBytes,
  documentCapabilities,
} from "@/lib/document-workspace/security";

describe("upload allow-list", () => {
  it("accepts safe legal document types", () => {
    expect(isAllowedUpload("order.pdf", "application/pdf")).toBe(true);
    expect(isAllowedUpload("statement.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe(true);
    expect(isAllowedUpload("photo.png", "image/png")).toBe(true);
  });

  it("rejects executable / active content", () => {
    expect(isAllowedUpload("malware.exe", "application/octet-stream")).toBe(false);
    expect(isAllowedUpload("script.js", "text/javascript")).toBe(false);
    expect(isAllowedUpload("page.html", "text/html")).toBe(false);
    expect(isAllowedUpload("vector.svg", "image/svg+xml")).toBe(false);
  });

  it("requires both extension and MIME to be allowed", () => {
    expect(isAllowedUpload("order.pdf", "text/html")).toBe(false);
  });
});

describe("safe inline preview", () => {
  it("allows only safe preview formats", () => {
    expect(isSafeInlinePreview("application/pdf")).toBe(true);
    expect(isSafeInlinePreview("image/png")).toBe(true);
    expect(isSafeInlinePreview("text/plain")).toBe(true);
    expect(isSafeInlinePreview("text/html")).toBe(false);
    expect(isSafeInlinePreview("application/vnd.ms-excel")).toBe(false);
  });
});

describe("safeContentDisposition", () => {
  it("sanitises quotes, slashes and control characters (header-injection safe)", () => {
    const value = safeContentDisposition('e"vil\r\nSet-Cookie: x=1/..\name.pdf', "attachment");
    expect(value.startsWith("attachment; filename=")).toBe(true);
    expect(value).not.toContain("\r");
    expect(value).not.toContain("\n");
    expect(value).not.toContain('"evil');
    expect(value).toContain("filename*=UTF-8''");
  });
});

describe("generateDocumentStorageKey", () => {
  it("builds a server-side key from firm/matter, never a client path", () => {
    const key = generateDocumentStorageKey("firm-a", "m1", "My File.PDF", () => 1000);
    expect(key).toBe("firm-a/m1/1000-doc.pdf");
    expect(key.includes("..")).toBe(false);
  });
});

describe("formatBytes", () => {
  it("formats human-readable sizes and unavailable", () => {
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(undefined)).toBe("Unknown size");
  });
});

describe("documentCapabilities", () => {
  it("derives from the RBAC matrix (paralegal reads/uploads, solicitor deletes)", () => {
    const para = documentCapabilities("PARALEGAL");
    expect(para.canView).toBe(true);
    expect(para.canUpload).toBe(true);
    expect(para.canDelete).toBe(false);
    const sol = documentCapabilities("SOLICITOR");
    expect(sol.canDelete).toBe(true);
    expect(sol.canManageBundles).toBe(true);
  });
});
