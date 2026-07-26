import type { Metadata } from "next";
import { PortalView } from "./portal-view";

export const metadata: Metadata = {
  title: "Client portal, Enluka LexSuite",
  robots: { index: false, follow: false },
};

export default function PortalPage() {
  return <PortalView />;
}
