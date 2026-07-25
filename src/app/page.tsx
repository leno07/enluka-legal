import { redirect } from "next/navigation";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { Landing } from "@/components/lexsuite/landing";

// Read the flag at request time so it can be toggled without a rebuild.
export const dynamic = "force-dynamic";

export default function Home() {
  // Flag OFF preserves existing behaviour (redirect straight to sign-in).
  if (!isFeatureEnabled("new_app_shell")) {
    redirect("/login");
  }
  return <Landing />;
}
