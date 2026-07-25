import { PDFDocument } from "pdf-lib";
import type { BundlePdfBuilder, BundleSourceDocument } from "./bundle-service";

/**
 * Concrete PDF bundle builder using the existing `pdf-lib` dependency (Milestone
 * 1C, Part F). Merges the source PDFs, in order, into a single document. Kept
 * separate from the service so the service stays unit-testable without pdf-lib.
 */
export const pdfLibBundleBuilder: BundlePdfBuilder = {
  async build(documents: BundleSourceDocument[]) {
    const merged = await PDFDocument.create();

    for (const source of documents) {
      // Only PDF sources are merged in this milestone; a non-PDF buffer throws,
      // which the service catches and records as a non-sensitive failure.
      const src = await PDFDocument.load(source.buffer);
      const pages = await merged.copyPages(src, src.getPageIndices());
      for (const page of pages) merged.addPage(page);
    }

    const bytes = await merged.save();
    return {
      pdf: Buffer.from(bytes),
      totalPages: merged.getPageCount(),
    };
  },
};
