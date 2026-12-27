// The dashboard needs six months of totals. Reading every posting on each visit
// used up the Firestore daily read quota, so older days are kept on the device as
// per-day totals (no customer details) and only recent days are read live.

/** date -> [total of all postings, total of collections only] */
export type DayTotals = Record<string, [number, number]>;

export interface DashboardHistory {
  /** First day NOT covered by `days`; from this day on, postings are read live. */
  cutoff: string;
  savedAt: number;
  days: DayTotals;
}

const LIVE_DAYS = 7;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const isoDay = (d: Date) => d.toISOString().split("T")[0];

export const sixMonthsAgo = (now = new Date()) => {
  const d = new Date(now);
  d.setMonth(d.getMonth() - 6);
  return isoDay(d);
};

export const newCutoff = (now = new Date()) => {
  const d = new Date(now);
  d.setDate(d.getDate() - LIVE_DAYS);
  return isoDay(d);
};

export const postingTotal = (p: any) => (p.amount || 0) + (p.penaltyAmount || 0) + (p.extraAmount || 0);

export const isCollection = (p: any) => p.status === "collection" || p.status === "extra_collection";

export const sumByDay = (postings: any[]): DayTotals => {
  const days: DayTotals = {};
  postings.forEach(p => {
    const day = days[p.date] || (days[p.date] = [0, 0]);
    const total = postingTotal(p);
    day[0] += total;
    if (isCollection(p)) day[1] += total;
  });
  return days;
};

const storageKey = (uid: string, lineId: string) => `dashHistory:v1:${uid}:${lineId}`;

export const loadHistory = (uid: string, lineId: string): DashboardHistory | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(uid, lineId)) || "null");
    return saved && saved.cutoff && saved.days ? saved : null;
  } catch {
    return null;
  }
};

export const isHistoryFresh = (h: DashboardHistory, now = Date.now()) =>
  now >= h.savedAt && now - h.savedAt < MAX_AGE_MS;

export const saveHistory = (uid: string, lineId: string, history: DashboardHistory) => {
  try {
    localStorage.setItem(storageKey(uid, lineId), JSON.stringify(history));
  } catch (err) {
    console.warn("Could not save dashboard history:", err);
  }
};
