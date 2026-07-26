// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ClientsListView } from "@/components/lexsuite/clients/clients-list-view";
import type { ClientListViewModel, ClientListFilters } from "@/lib/client-360/types";

const model: ClientListViewModel = {
  items: [
    {
      id: "c1",
      type: "organisation",
      displayName: "Aldgate Holdings",
      email: "ops@aldgate.example",
      activeMatters: 3,
      requiringAttention: 1,
      archived: false,
    },
  ],
  total: 1,
  truncated: false,
};

const filters: ClientListFilters = { status: "active", limit: 50 };
const props = { filters, hrefFor: () => "#", resetHref: "/clients" };

describe("ClientsListView", () => {
  it("renders the heading, search and filter groups", () => {
    render(<ClientsListView model={model} {...props} />);
    expect(screen.getByRole("heading", { name: "Clients" })).toBeTruthy();
    expect(screen.getByLabelText("Search clients")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Client type" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Client status" })).toBeTruthy();
  });

  it("renders a client card with an accessible Client 360 link", () => {
    render(<ClientsListView model={model} {...props} />);
    expect(screen.getByText("Aldgate Holdings")).toBeTruthy();
    expect(screen.getByText("1 need attention")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open Client 360 for Aldgate Holdings" })).toBeTruthy();
  });

  it("shows a New client action only when permitted", () => {
    const { rerender } = render(<ClientsListView model={model} canCreate {...props} />);
    expect(screen.getByRole("link", { name: /New client/ })).toBeTruthy();
    rerender(<ClientsListView model={model} canCreate={false} {...props} />);
    expect(screen.queryByRole("link", { name: /New client/ })).toBeNull();
  });

  it("renders loading, error and empty states", () => {
    const { rerender } = render(<ClientsListView isLoading {...props} />);
    expect(screen.getByRole("status")).toBeTruthy();
    rerender(<ClientsListView isError {...props} />);
    expect(screen.getByRole("alert").textContent).toContain("Unable to load clients");
    rerender(<ClientsListView model={{ items: [], total: 0, truncated: false }} {...props} />);
    expect(screen.getByText("No clients yet")).toBeTruthy();
  });
});
