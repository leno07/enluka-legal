"use client";

import { useAuth } from "@/providers/auth-provider";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { buildWorkspaceContext } from "@/lib/workspaces/workspace-context";
import { canUseResearch } from "@/lib/legal-research/entitlements";
import { ResearchNav } from "@/components/lexsuite/research/research-nav";
import { FeatureDisabledState, PermissionDeniedState } from "@/components/lexsuite/research/research-states";
import { PageHeading } from "@/components/lexsuite/page-heading";

/**
 * Legal Research workspace layout (Milestone 3Q-R2A). Client-side flag + capability
 * gating for UX; the server authorises every route/API. A System Administrator is
 * denied here (no research capability), matching the server. Fixture/demonstration
 * data is always labelled as such by the pages within.
 */
export default function ResearchLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const enabled = useFeatureFlag("legal_research_workspace");

  const content = () => {
    if (!enabled) return <FeatureDisabledState />;
    if (!user) return null;
    const workspace = buildWorkspaceContext({ firmId: user.firmId, userId: user.id, role: user.role });
    if (!canUseResearch(workspace)) return <PermissionDeniedState />;
    return (
      <>
        <ResearchNav />
        <div className="mt-6">{children}</div>
      </>
    );
  };

  return (
    <div className="p-4 md:p-6">
      <PageHeading
        eyebrow="Legal research"
        title="Authority Intelligence"
        description="Governed, source-linked legal research. Results are never exhaustive; authorities require verification and human review."
      />
      <div className="mt-6">{content()}</div>
    </div>
  );
}
