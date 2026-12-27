import { describe, expect, it } from "vitest";
import { isCollection, isHistoryFresh, newCutoff, postingTotal, sixMonthsAgo, sumByDay } from "@/lib/dashboardHistory";

const statuses = ["collection", "extra_collection", "disbursement", "penalty", "charge"];
const now = new Date("2026-12-27T06:00:00Z");
const postings = Array.from({ length: 5000 }, (_, i) => ({
  date: new Date(now.getTime() - ((i * 37) % 200) * 86400000).toISOString().split("T")[0],
  status: statuses[i % statuses.length],
  amount: (i * 13) % 1000,
  ...(i % 7 === 0 ? { penaltyAmount: 50 } : {}),
  ...(i % 11 === 0 ? { extraAmount: 20 } : {}),
}));

describe("dashboard history", () => {
  it("history plus live days equals summing every posting", () => {
    const from = sixMonthsAgo(now);
    const cutoff = newCutoff(now);
    const inRange = postings.filter(p => p.date >= from);
    const days = {
      ...sumByDay(inRange.filter(p => p.date < cutoff)),
      ...sumByDay(inRange.filter(p => p.date >= cutoff)),
    };
    const sum = (list: any[]) => list.reduce((t, p) => t + postingTotal(p), 0);
    expect(Object.values(days).reduce((t, d) => t + d[0], 0)).toBe(sum(inRange));
    expect(Object.values(days).reduce((t, d) => t + d[1], 0)).toBe(sum(inRange.filter(isCollection)));
    for (const month of new Set(inRange.map(p => p.date.slice(0, 7)))) {
      const got = Object.entries(days).filter(([d]) => d.startsWith(month)).reduce((t, [, d]) => t + d[0], 0);
      expect(got).toBe(sum(inRange.filter(p => p.date.startsWith(month))));
    }
  });

  it("expires after a week", () => {
    const h = { cutoff: "2026-12-20", savedAt: now.getTime(), days: {} };
    expect(isHistoryFresh(h, now.getTime() + 6 * 86400000)).toBe(true);
    expect(isHistoryFresh(h, now.getTime() + 8 * 86400000)).toBe(false);
  });
});
