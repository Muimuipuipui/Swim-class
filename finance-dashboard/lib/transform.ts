import { formatInTimeZone } from "date-fns-tz";
import type {
  DashboardPayload,
  FlagReason,
  FlaggedTransaction,
  MerchantCompare,
  MonthFlow,
  PurposeHint,
  SourceMonth,
  Subscription,
  Transaction,
} from "./types";

const TZ = "Asia/Singapore";
const SOURCE_KEYS = ["DBS Email", "DBS Transfer", "DBS PayLah"] as const;

/** Obvious food / retail merchant fragments for PayLah Scan & Pay. */
const OBVIOUS_FOOD_HINTS = [
  "chicken",
  "nasi",
  "drinks",
  "drink",
  "meal",
  "meals",
  "food",
  "foods",
  "cafe",
  "coffee",
  "kopi",
  "tea",
  "bakery",
  "bread",
  "sushi",
  "ramen",
  "noodle",
  "pizza",
  "burger",
  "kitchen",
  "stall",
  "restaurant",
  "bistro",
  "diner",
  "canteen",
  "hawker",
  "mcdonald",
  "kfc",
  "subway",
  "starbucks",
  "fairprice",
  "cold storage",
  "sheng siong",
  "7-eleven",
  "cheers",
  "supersnacks",
  "jollibee",
  "udon",
  "korean",
  "muslim delight",
  "fauzia",
  "pondok",
  "fresh chicken",
  "u town",
  "nus ",
  "mvr",
  "blwm",
  "thrive",
  "hwang",
];

const PERSON_NAME_HINT =
  /^[A-Za-z][A-Za-z.'\-]*(?:\s+[A-Za-z][A-Za-z.'\-]*){0,3}$/;

export function monthKeyFromIso(dateIso: string): string {
  return formatInTimeZone(new Date(dateIso), TZ, "yyyy-MM");
}

export function monthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1, 1));
  return formatInTimeZone(d, TZ, "MMM yyyy");
}

/** Normalize Transaction Ref for duplicate detection (collapse whitespace). */
export function normalizeRef(ref: string | null | undefined): string {
  return (ref ?? "").replace(/\s+/g, " ").trim().toUpperCase();
}

/**
 * Prefer longer spaced PayNow refs when two rows share a prefix after
 * whitespace normalization (e.g. "PIB…7112 C130…" vs "PIB…7112").
 */
export function dedupeTransactions(rows: Transaction[]): {
  kept: Transaction[];
  removed: number;
} {
  const byExactRef = new Map<string, Transaction>();
  const noRef: Transaction[] = [];

  for (const row of rows) {
    const ref = normalizeRef(row.transactionRef);
    if (!ref) {
      noRef.push(row);
      continue;
    }
    const existing = byExactRef.get(ref);
    if (!existing) {
      byExactRef.set(ref, row);
    }
  }

  const refList = [...byExactRef.entries()];
  const drop = new Set<string>();

  for (let i = 0; i < refList.length; i++) {
    const [refA, a] = refList[i];
    for (let j = i + 1; j < refList.length; j++) {
      const [refB, b] = refList[j];
      if (a.merchant !== b.merchant) continue;
      if (a.amount !== b.amount) continue;
      if (a.direction !== b.direction) continue;
      if (a.monthKey !== b.monthKey) continue;
      const dayA = a.dateIso.slice(0, 10);
      const dayB = b.dateIso.slice(0, 10);
      if (dayA !== dayB) continue;

      const compactA = refA.replace(/\s+/g, "");
      const compactB = refB.replace(/\s+/g, "");
      if (compactA === compactB) {
        if (refA.length >= refB.length) drop.add(refB);
        else drop.add(refA);
        continue;
      }
      if (compactA.startsWith(compactB) || compactB.startsWith(compactA)) {
        if (refA.length >= refB.length) drop.add(refB);
        else drop.add(refA);
      }
    }
  }

  const kept = [
    ...refList.filter(([ref]) => !drop.has(ref)).map(([, row]) => row),
    ...noRef,
  ];
  return { kept, removed: rows.length - kept.length };
}

function isObviousFoodMerchant(merchant: string): boolean {
  const m = merchant.toLowerCase();
  return OBVIOUS_FOOD_HINTS.some((h) => m.includes(h));
}

function looksLikePersonName(merchant: string): boolean {
  const m = merchant.trim();
  if (!m || m.length < 2) return false;
  if (/\d/.test(m)) return false;
  if (/pte|ltd|llc|inc|corp|shop|store|group|technologies/i.test(m)) {
    return false;
  }
  if (/X{2,}/i.test(m)) return true;
  return PERSON_NAME_HINT.test(m) && m.split(/\s+/).length <= 4;
}

/**
 * User clarifications (2026-12-13) — light labels only, no full taxonomy.
 * SIM stays unclear.
 */
export function resolvePurposeHint(tx: Transaction): PurposeHint {
  const m = (tx.merchant || "").toLowerCase();
  const type = tx.transactionType || "";

  if (/you technologies/i.test(tx.merchant || "")) return "youtrip_flights";
  if (/qb net/i.test(tx.merchant || "")) return "haircut";
  if (/gojek/i.test(tx.merchant || "")) return "transport";
  if (/wex\s*shx\s*yonxx\s*rox/i.test(tx.merchant || "") || /\broy\b/i.test(m)) {
    return "drink";
  }
  // SIM — user unsure; leave null so it stays flagged
  if (/^sim$/i.test((tx.merchant || "").trim())) return null;

  if (
    tx.source === "DBS PayLah" &&
    (type === "Scan & Pay" || type === "PayLah Refund") &&
    isObviousFoodMerchant(tx.merchant || "")
  ) {
    return "food";
  }

  return tx.purposeHint ?? null;
}

const PURPOSE_LABEL: Record<Exclude<PurposeHint, null>, string> = {
  food: "food",
  drink: "drink",
  transport: "transport",
  haircut: "haircut",
  youtrip_flights: "YouTrip (Korea flights)",
};

export function purposeLabel(hint: PurposeHint): string | null {
  if (!hint) return null;
  return PURPOSE_LABEL[hint];
}

export function enrichWithPurpose(tx: Transaction): Transaction {
  return { ...tx, purposeHint: resolvePurposeHint(tx) };
}

export function flagTransaction(tx: Transaction): FlaggedTransaction | null {
  const reasons: FlagReason[] = [];
  const notes: string[] = [];
  const enriched = enrichWithPurpose(tx);
  const purpose = enriched.purposeHint;

  if (!tx.merchant?.trim()) {
    reasons.push("missing_merchant");
    notes.push("Missing merchant / counterparty");
  }

  if (!normalizeRef(tx.transactionRef) && tx.source !== "DBS Email") {
    reasons.push("missing_ref");
    notes.push("Missing transaction ref");
  }

  if (tx.currency && tx.currency !== "SGD") {
    reasons.push("non_sgd");
    notes.push(`Non-SGD currency (${tx.currency})`);
  }

  if (tx.direction === "Out" && tx.amount >= 250) {
    // Don't flag known YouTrip flight top-ups as anomalies alone if labeled
    if (purpose !== "youtrip_flights") {
      reasons.push("large_out");
      notes.push("Large outflow (≥ S$250)");
    }
  }

  if (tx.source === "DBS PayLah") {
    const type = tx.transactionType || "";
    const merchant = (tx.merchant || "").trim();

    // SIM — explicit needs clarification
    if (/^sim$/i.test(merchant)) {
      reasons.push("paylah_needs_clarification");
      notes.push("SIM Scan & Pay — maybe food; needs clarification");
    } else if (purpose) {
      // Clarified / obvious — no PayLah flag
    } else if (
      type === "PayLah Transfer" ||
      (type === "PayNow" && looksLikePersonName(merchant))
    ) {
      reasons.push("paylah_person_transfer");
      notes.push("PayLah person-to-person — needs clarification");
    } else if (
      type === "Scan & Pay" &&
      merchant &&
      !isObviousFoodMerchant(merchant)
    ) {
      reasons.push("paylah_ambiguous_merchant");
      notes.push("PayLah merchant purpose unclear — do not guess");
    }
  }

  if (reasons.length === 0) return null;
  return { ...enriched, reasons, note: notes.join(" · ") };
}

function sumOutBySource(
  rows: Transaction[],
  monthKey: string,
): Record<(typeof SOURCE_KEYS)[number] | "Other", number> {
  const out = {
    "DBS Email": 0,
    "DBS Transfer": 0,
    "DBS PayLah": 0,
    Other: 0,
  };
  for (const r of rows) {
    if (r.monthKey !== monthKey || r.direction !== "Out") continue;
    if ((SOURCE_KEYS as readonly string[]).includes(r.source)) {
      out[r.source as (typeof SOURCE_KEYS)[number]] += r.amount;
    } else {
      out.Other += r.amount;
    }
  }
  return out;
}

export function buildDashboard(
  transactions: Transaction[],
  subscriptions: Subscription[],
  opts: { dataMode: "live" | "snapshot" },
): DashboardPayload {
  const withMonths = transactions.map((t) => ({
    ...enrichWithPurpose(t),
    monthKey: t.monthKey || (t.dateIso ? monthKeyFromIso(t.dateIso) : ""),
  }));

  const { kept, removed } = dedupeTransactions(withMonths);

  const monthSet = new Set(kept.map((t) => t.monthKey).filter(Boolean));
  const monthsSorted = [...monthSet].sort();

  const months: MonthFlow[] = monthsSorted.map((monthKey) => {
    let inn = 0;
    let out = 0;
    for (const t of kept) {
      if (t.monthKey !== monthKey) continue;
      if (t.direction === "In") inn += t.amount;
      else out += t.amount;
    }
    return {
      monthKey,
      label: monthLabel(monthKey),
      in: round2(inn),
      out: round2(out),
      net: round2(inn - out),
    };
  });

  const sourceStack: SourceMonth[] = monthsSorted.map((monthKey) => {
    const s = sumOutBySource(kept, monthKey);
    return {
      monthKey,
      label: monthLabel(monthKey),
      "DBS Email": round2(s["DBS Email"]),
      "DBS Transfer": round2(s["DBS Transfer"]),
      "DBS PayLah": round2(s["DBS PayLah"]),
      Other: round2(s.Other),
    };
  });

  const currentMonthKey =
    monthsSorted[monthsSorted.length - 1] ??
    formatInTimeZone(new Date(), TZ, "yyyy-MM");
  const priorMonthKey =
    monthsSorted.length >= 2
      ? monthsSorted[monthsSorted.length - 2]
      : currentMonthKey;

  const spendByMerchant = (monthKey: string) => {
    const map = new Map<string, number>();
    for (const t of kept) {
      if (t.monthKey !== monthKey || t.direction !== "Out") continue;
      const key = t.merchant?.trim() || "(unknown)";
      map.set(key, (map.get(key) ?? 0) + t.amount);
    }
    return map;
  };

  const thisMap = spendByMerchant(currentMonthKey);
  const priorMap = spendByMerchant(priorMonthKey);
  const merchants = new Set([...thisMap.keys(), ...priorMap.keys()]);
  const topMerchants: MerchantCompare[] = [...merchants]
    .map((merchant) => {
      const thisMonth = thisMap.get(merchant) ?? 0;
      const priorMonth = priorMap.get(merchant) ?? 0;
      return {
        merchant,
        thisMonth: round2(thisMonth),
        priorMonth: round2(priorMonth),
        delta: round2(thisMonth - priorMonth),
      };
    })
    .sort(
      (a, b) =>
        Math.max(b.thisMonth, b.priorMonth) -
        Math.max(a.thisMonth, a.priorMonth),
    )
    .slice(0, 12);

  const flagged = kept
    .map(flagTransaction)
    .filter((f): f is FlaggedTransaction => f !== null)
    .sort((a, b) => b.dateIso.localeCompare(a.dateIso))
    .slice(0, 80);

  const subscriptionMonthlyTotal = round2(
    subscriptions.reduce((s, x) => s + (x.amount || 0), 0),
  );

  return {
    generatedAt: new Date().toISOString(),
    timezone: TZ,
    currencyPrimary: "SGD",
    dataMode: opts.dataMode,
    transactionCount: kept.length,
    dedupedCount: removed,
    months,
    sourceStack,
    topMerchants,
    subscriptions: [...subscriptions].sort((a, b) => b.amount - a.amount),
    subscriptionMonthlyTotal,
    flagged,
    currentMonthKey,
    priorMonthKey,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function mapNotionRow(raw: Record<string, unknown>): Transaction {
  const dateIso = String(
    raw["date:Date:start"] ?? raw.dateIso ?? raw.date ?? "",
  );
  const url = String(raw.url ?? "");
  const id = url.split("/").pop()?.split("?")[0] ?? dateIso + String(raw.Name);
  const base: Transaction = {
    id,
    url,
    name: String(raw.Name ?? raw.name ?? ""),
    merchant: String(raw.Merchant ?? raw.merchant ?? ""),
    amount: Number(raw.Amount ?? raw.amount ?? 0),
    currency: String(raw.Currency ?? raw.currency ?? "SGD"),
    direction: String(raw.Direction ?? raw.direction ?? "Out") as "In" | "Out",
    source: String(raw.Source ?? raw.source ?? ""),
    transactionType: String(
      raw["Transaction Type"] ?? raw.transactionType ?? "",
    ),
    transactionRef: String(
      raw["Transaction Ref"] ?? raw.transactionRef ?? "",
    ),
    dateIso,
    monthKey: dateIso ? monthKeyFromIso(dateIso) : "",
  };
  return enrichWithPurpose(base);
}
