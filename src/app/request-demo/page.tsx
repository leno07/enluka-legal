import type { Metadata } from "next";
import { RequestDemoView } from "./request-demo-view";

export const metadata: Metadata = {
  title: "Request a demonstration, Enluka LexSuite",
  description:
    "See how Enluka LexSuite runs matters, deadlines, documents and client care in one auditable workspace.",
};

export default function RequestDemoPage() {
  return <RequestDemoView />;
}
