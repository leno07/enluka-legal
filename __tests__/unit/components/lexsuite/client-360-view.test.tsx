// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Client360View } from "@/components/lexsuite/clients/client-360-view";
import type { Client360ViewModel } from "@/lib/client-360/types";

function makeModel(over: Partial<Client360ViewModel> = {}): Client360ViewModel {
  return {
    client: {
      id: "c1",
      type: "organisation",
      displayName: "Aldgate Holdings",
      archived: false,
      ...over.client,
    },
    matterSummary: { total: 2, active: 1, archived: 1, requiringAttention: 1, documentCount: 4, documentsOnHold: 0, ...over.matterSummary },
    matters: over.matters ?? [
      { id: "m1", reference: "MAT-2026-0001", title: "Disclosure", status: "ACTIVE", requiresAttention: true },
    ],
    recentActivity: over.recentActivity ?? [],
    contactQuality: {
      missingEmail: true,
      missingPhone: true,
      missingAddress: true,
      unlinkedLegacyMatters: 0,
      ...over.contactQuality,
    },
  };
}

describe("Client360View", () => {
  it("renders the client header", () => {
    render(<Client360View model={makeModel()} />);
    expect(screen.getByRole("heading", { name: "Aldgate Holdings" })).toBeTruthy();
    expect(screen.getByText(/1 active matter/)).toBeTruthy();
  });

  it("uses explicit missing-data wording", () => {
    render(<Client360View model={makeModel()} />);
    expect(screen.getAllByText("No email recorded").length).toBeGreaterThan(0);
    expect(screen.getAllByText("No telephone number recorded").length).toBeGreaterThan(0);
    expect(screen.getAllByText("No address recorded").length).toBeGreaterThan(0);
  });

  it("links matters to their command centre", () => {
    render(<Client360View model={makeModel()} />);
    const links = screen.getAllByRole("link", { name: /MAT-2026-0001/ });
    expect(links.length).toBeGreaterThan(0);
    expect(links[0].getAttribute("href")).toBe("/matters/m1");
  });

  it("shows data-quality notices and an archived state", () => {
    render(
      <Client360View
        model={makeModel({
          client: { id: "c1", type: "person", displayName: "J Smith", archived: true },
          contactQuality: { missingEmail: false, missingPhone: false, missingAddress: false, unlinkedLegacyMatters: 3 },
        })}
      />,
    );
    expect(screen.getByText(/3 matter\(s\) share this name/)).toBeTruthy();
    expect(screen.getByText("Archived client still has active matters")).toBeTruthy();
  });

  it("shows an empty matters state when there are none", () => {
    render(<Client360View model={makeModel({ matters: [], matterSummary: { total: 0, active: 0, archived: 0, requiringAttention: 0, documentCount: 0, documentsOnHold: 0 } })} />);
    expect(screen.getByText("No linked matters")).toBeTruthy();
  });
});
