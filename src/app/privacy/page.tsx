import type { Metadata } from "next";
import { LegalPage } from "@/components/lexsuite/legal-page";

export const metadata: Metadata = { title: "Privacy — Enluka LexSuite" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy notice" updated="July 2026">
      <p>
        Enluka Ltd (&quot;Enluka&quot;, &quot;we&quot;) is committed to protecting personal data in line with UK GDPR
        and the Data Protection Act 2018. This notice summarises how we handle information; it is a
        template pending final review by our Data Protection Officer.
      </p>
      <h2>Information we process</h2>
      <p>
        For enquiries and demonstrations we collect the name, firm, email, phone and any message you
        provide. For firms using Enluka LexSuite, we process the matter, client and document data your
        firm enters, on your firm&apos;s instructions, as a processor.
      </p>
      <h2>How we use it</h2>
      <p>
        To respond to enquiries, arrange demonstrations, provide and secure the service, and meet legal
        obligations. We do not sell personal data.
      </p>
      <h2>Security</h2>
      <p>
        Access is governed by role-based permissions and per-firm tenant isolation, with an auditable
        action history. Data is encrypted in transit.
      </p>
      <h2>Your rights</h2>
      <p>
        You have rights of access, rectification, erasure and objection. To exercise them, contact
        admin@enluka.org.uk.
      </p>
    </LegalPage>
  );
}
