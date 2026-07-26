import type { Metadata } from "next";
import { MatterView } from "./matter-view";

export const metadata: Metadata = {
  title: "Matter, Enluka LexSuite client portal",
  robots: { index: false, follow: false },
};

export default async function PortalMatterPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = await params;
  return <MatterView matterId={matterId} />;
}
