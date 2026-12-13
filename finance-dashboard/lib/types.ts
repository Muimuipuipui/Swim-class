export type Direction = "In" | "Out";
export type Source = "DBS Email" | "DBS Transfer" | "DBS PayLah" | string;
export type Currency = "SGD" | "USD" | "AUD" | "CNY" | string;

/** Light purpose labels only — not a full taxonomy. */
export type PurposeHint =
  | "food"
  | "drink"
  | "transport"
  | "haircut"
  | "youtrip_flights"
  | null;

export type Transaction = {
  id: string;
  url: string;
  name: string;
  merchant: string;
  amount: number;
  currency: Currency;
  direction: Direction;
  source: Source;
  transactionType: string;
  transactionRef: string;
  /** ISO date/datetime in UTC from Notion */
  dateIso: string;
  /** Asia/Singapore calendar month key YYYY-MM */
  monthKey: string;
  /** Optional light purpose from user clarifications or obvious merchants */
  purposeHint?: PurposeHint;
};

export type Subscription = {
  id: string;
  url: string;
  name: string;
  amount: number;
};

export type FlagReason =
  | "paylah_person_transfer"
  | "paylah_ambiguous_merchant"
  | "paylah_needs_clarification"
  | "missing_merchant"
  | "missing_ref"
  | "non_sgd"
  | "large_out";

export type FlaggedTransaction = Transaction & {
  reasons: FlagReason[];
  note: string;
};

export type MonthFlow = {
  monthKey: string;
  label: string;
  in: number;
  out: number;
  net: number;
};

export type SourceMonth = {
  monthKey: string;
  label: string;
  "DBS Email": number;
  "DBS Transfer": number;
  "DBS PayLah": number;
  Other: number;
};

export type MerchantCompare = {
  merchant: string;
  thisMonth: number;
  priorMonth: number;
  delta: number;
};

export type DashboardPayload = {
  generatedAt: string;
  timezone: "Asia/Singapore";
  currencyPrimary: "SGD";
  dataMode: "live" | "snapshot";
  transactionCount: number;
  dedupedCount: number;
  months: MonthFlow[];
  sourceStack: SourceMonth[];
  topMerchants: MerchantCompare[];
  subscriptions: Subscription[];
  subscriptionMonthlyTotal: number;
  flagged: FlaggedTransaction[];
  currentMonthKey: string;
  priorMonthKey: string;
};
