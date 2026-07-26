import type { Metadata } from "next";
import { LegalPage } from "@/components/lexsuite/legal-page";

export const metadata: Metadata = { title: "Terms — Enluka LexSuite" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service" updated="July 2026">
      <p>
        These terms are a summary template pending final legal review. Use of Enluka LexSuite is subject
        to a written agreement between Enluka Ltd and your firm.
      </p>
      <h2>Service</h2>
      <p>
        Enluka LexSuite is provided to support legal-practice operations. It is not legal advice and does
        not replace professional judgement. Legal accounting, AML/KYC and SRA controls require specialist
        configuration and review before live use.
      </p>
      <h2>Acceptable use</h2>
      <p>
        You agree to use the service lawfully, to keep credentials secure, and not to attempt to access
        another firm&apos;s data.
      </p>
      <h2>Availability</h2>
      <p>
        We aim for high availability but do not warrant uninterrupted service. Service levels are set out
        in your firm&apos;s agreement.
      </p>
      <h2>Contact</h2>
      <p>For questions about these terms, contact admin@enluka.org.uk.</p>
    </LegalPage>
  );
}
