// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MatterCommandCentre } from "@/components/lexsuite/matter/matter-command-centre";
import type { MatterCommandCentreViewModel } from "@/lib/matter-command-centre/types";

function makeModel(
  over: Partial<MatterCommandCentreViewModel> = {},
): MatterCommandCentreViewModel {
  return {
    header: {
      id: "m1",
      reference: "MAT-2026-0001",
      title: "Aldgate Holdings v Renforth",
      clientDisplayName: "Aldgate Holdings",
      clientLinked: false,
      status: "ACTIVE",
      court: "High Court",
      responsibleOwner: "Ada Counsel",
      openedAt: "2026-01-10T00:00:00Z",
      archived: false,
      restricted: false,
      ...over.header,
    },
    pulse: {
      urgency: "high",
      nextDeadline: "28 Jul 2026",
      openTasks: 3,
      clientSentiment: "neutral",
      wipPounds: 0,
      canViewFinancials: false,
      unresolvedApprovals: 1,
      riskFlags: ["1 key date(s) overdue"],
      ...over.pulse,
    },
    nextActions: over.nextActions ?? [],
    risks: over.risks ?? [],
    chronology: over.chronology ?? [],
    directions: over.directions ?? [],
    keyDates: over.keyDates ?? [
      { id: "k1", title: "File defence", dueLabel: "Overdue by 2 days", status: "OVERDUE", confirmed: false },
    ],
    documents: over.documents ?? [],
    documentLifecycle: over.documentLifecycle ?? {
      legalHoldCount: 0,
      activeShareCount: 0,
      retentionReviewCount: 0,
    },
    bundles: over.bundles ?? [{ id: "b1", title: "Trial bundle", status: "FAILED", failed: true }],
    canViewFinancials: over.canViewFinancials ?? false,
    financialsAvailable: false,
  };
}

describe("MatterCommandCentre", () => {
  it("renders the matter header details", () => {
    render(<MatterCommandCentre model={makeModel()} showPulse />);
    expect(screen.getByRole("heading", { name: "Aldgate Holdings v Renforth" })).toBeTruthy();
    expect(screen.getByText("MAT-2026-0001")).toBeTruthy();
    expect(screen.getByText(/Owner: Ada Counsel/)).toBeTruthy();
  });

  it("uses explicit wording for a missing owner", () => {
    render(<MatterCommandCentre model={makeModel({ header: { responsibleOwner: undefined } as never })} showPulse />);
    expect(screen.getByText(/Owner: Unassigned/)).toBeTruthy();
  });

  it("shows Matter Pulse only when enabled", () => {
    const { rerender } = render(<MatterCommandCentre model={makeModel()} showPulse />);
    expect(screen.getByRole("complementary", { name: "Matter Pulse" })).toBeTruthy();
    rerender(<MatterCommandCentre model={makeModel()} showPulse={false} />);
    expect(screen.queryByRole("complementary", { name: "Matter Pulse" })).toBeNull();
  });

  it("shows key-date confirmation state and failed bundles", () => {
    render(<MatterCommandCentre model={makeModel()} showPulse />);
    expect(screen.getByText("Overdue by 2 days")).toBeTruthy();
    expect(screen.getByText("Generation failed")).toBeTruthy();
  });

  it("hides financial figures without permission and explains availability with it", () => {
    const { rerender } = render(<MatterCommandCentre model={makeModel({ canViewFinancials: false })} showPulse />);
    // The financial section carries a specific restricted message.
    expect(screen.getByText(/do not have financial access/)).toBeTruthy();
    rerender(<MatterCommandCentre model={makeModel({ canViewFinancials: true })} showPulse />);
    expect(screen.getByText(/not yet available/)).toBeTruthy();
  });

  it("renders empty-section states safely", () => {
    render(<MatterCommandCentre model={makeModel({ nextActions: [], chronology: [] })} showPulse />);
    expect(screen.getByText("Nothing needs action right now")).toBeTruthy();
    expect(screen.getByText("No recent activity on this matter")).toBeTruthy();
  });

  it("shows a Client 360 link for a linked matter when Client 360 is enabled", () => {
    render(
      <MatterCommandCentre
        model={makeModel({ header: { clientLinked: true, clientId: "c1" } as never })}
        showPulse
        client360Enabled
      />,
    );
    const link = screen.getByRole("link", { name: "View Client 360" });
    expect(link.getAttribute("href")).toBe("/clients/c1");
  });

  it("hides the Client 360 link when the flag is off", () => {
    render(
      <MatterCommandCentre
        model={makeModel({ header: { clientLinked: true, clientId: "c1" } as never })}
        showPulse
        client360Enabled={false}
      />,
    );
    expect(screen.queryByRole("link", { name: "View Client 360" })).toBeNull();
  });

  it("shows legacy 'Client not linked' wording when no contact is linked", () => {
    render(<MatterCommandCentre model={makeModel()} showPulse client360Enabled />);
    expect(screen.getByText("Client not linked")).toBeTruthy();
  });

  it("links documents to the workspace when document_workspace_v2 is enabled", () => {
    render(
      <MatterCommandCentre
        model={makeModel({
          documents: [{ id: "doc1", fileName: "witness.pdf", category: "WITNESS_STATEMENT", onLegalHold: false }],
        })}
        showPulse
        documentWorkspaceEnabled
      />,
    );
    expect(screen.getByRole("link", { name: "witness.pdf" }).getAttribute("href")).toBe("/documents/doc1");
    expect(screen.getByRole("link", { name: "View all in Document Workspace" }).getAttribute("href")).toBe(
      "/documents?matterId=m1",
    );
  });
});
