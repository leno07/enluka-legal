import type { Metadata } from "next";
import { LegalPage } from "@/components/lexsuite/legal-page";

export const metadata: Metadata = { title: "Accessibility — Enluka LexSuite" };

export default function AccessibilityPage() {
  return (
    <LegalPage title="Accessibility" updated="July 2026">
      <p>
        We want Enluka LexSuite to be usable by everyone. We design towards the WCAG 2.2 AA principles;
        this statement describes our approach and is not a claim of formal certification.
      </p>
      <h2>What we do</h2>
      <p>
        Keyboard-operable interfaces, visible focus, labelled form fields and controls, meaningful
        headings and landmarks, status conveyed with text (not colour alone), responsive layouts and
        support for 200% zoom.
      </p>
      <h2>Known limitations</h2>
      <p>
        Some advanced views are still being reviewed against assistive technologies. We welcome feedback
        and address issues on a prioritised basis.
      </p>
      <h2>Feedback</h2>
      <p>
        If you encounter an accessibility barrier, please tell us at admin@enluka.org.uk and we will
        respond promptly.
      </p>
    </LegalPage>
  );
}
