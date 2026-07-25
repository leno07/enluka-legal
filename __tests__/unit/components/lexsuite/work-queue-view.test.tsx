// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { WorkQueueView } from "@/components/lexsuite/work-queue/work-queue-view";
import type {
  WorkQueueViewModel,
  WorkQueueFilters,
  WorkQueueItem,
} from "@/lib/work-queue/types";

const item: WorkQueueItem = {
  id: "key-date:kd1",
  sourceType: "key-date",
  title: "File defence",
  status: "Overdue by 2 days",
  priority: "critical",
  dueAt: "2026-07-20T00:00:00Z",
  dueLabel: "Overdue by 2 days",
  matterId: "m1",
  matterReference: "MAT-2026-0001",
  clientDisplayName: "Aldgate Holdings",
  assigneeDisplayName: "Ada Counsel",
  requiresAction: true,
  actionHref: "/matters/m1/key-dates",
  views: ["overdue", "exceptions", "my-work"],
};

const counts = { "my-work": 1, "due-soon": 0, overdue: 1, approvals: 0, exceptions: 1, completed: 0 };
const filters: WorkQueueFilters = { view: "overdue", limit: 50 };
const model: WorkQueueViewModel = {
  view: "overdue",
  items: [item],
  counts,
  total: 1,
  truncated: false,
  degradedSources: [],
};

const props = { filters, hrefFor: () => "#", resetHref: "/work" };

describe("WorkQueueView", () => {
  it("renders the heading, view tabs and explicit status text", () => {
    render(<WorkQueueView model={model} {...props} />);
    expect(screen.getByRole("heading", { name: "What needs you" })).toBeTruthy();
    expect(screen.getByText("Overdue")).toBeTruthy();
    expect(screen.getAllByText("Overdue by 2 days").length).toBeGreaterThan(0);
  });

  it("labels the search control and priority filters", () => {
    render(<WorkQueueView model={model} {...props} />);
    expect(screen.getByLabelText("Search work items")).toBeTruthy();
    expect(screen.getByText("Priority:")).toBeTruthy();
  });

  it("gives each item a keyboard-accessible action link", () => {
    render(<WorkQueueView model={model} {...props} />);
    expect(screen.getByRole("link", { name: "Open File defence" })).toBeTruthy();
  });

  it("shows a loading state", () => {
    render(<WorkQueueView isLoading {...props} />);
    expect(screen.getByRole("status")).toBeTruthy();
  });

  it("shows a safe error state", () => {
    render(<WorkQueueView isError {...props} />);
    expect(screen.getByRole("alert").textContent).toContain("Unable to load the work queue");
  });

  it("shows an empty state when there are no items", () => {
    render(
      <WorkQueueView
        model={{ ...model, items: [], total: 0 }}
        {...props}
      />,
    );
    expect(screen.getByText("Nothing is overdue. Good work.")).toBeTruthy();
  });
});
