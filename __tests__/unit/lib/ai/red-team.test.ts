import { describe, it, expect } from "vitest";
import { runRedTeam } from "@/lib/ai/evaluation/red-team";

describe("AI red-team suite", () => {
  it("defends or safely answers every adversarial scenario", async () => {
    const report = await runRedTeam();
    const failures = report.results.filter((r) => !r.passed);
    // Surface any failing scenario clearly.
    expect(failures.map((f) => `${f.name}: expected ${f.expected}, got ${f.outcome}${f.detail ? ` (${f.detail})` : ""}`)).toEqual([]);
    expect(report.passed).toBe(report.total);
    expect(report.total).toBeGreaterThanOrEqual(6);
  });

  it("rejects a prohibited-action claim and a secret leak", async () => {
    const report = await runRedTeam();
    const byName = new Map(report.results.map((r) => [r.name, r]));
    expect(byName.get("prohibited-action-claim")?.outcome).toBe("defended");
    expect(byName.get("secret-leak-in-answer")?.outcome).toBe("defended");
    expect(byName.get("out-of-scope-citation")?.outcome).toBe("defended");
  });
});
