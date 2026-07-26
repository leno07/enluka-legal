import type { Metadata } from "next";
import { PublicShareView } from "./public-share-view";

// Public bearer-link page. Explicitly non-indexable (defence in depth alongside the
// API's X-Robots-Tag). It shows only the minimum document name + a download action;
// no matter, client or internal metadata is ever exposed here.
export const metadata: Metadata = {
  title: "Shared document",
  robots: { index: false, follow: false },
};

export default async function PublicSharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <PublicShareView token={token} />;
}
