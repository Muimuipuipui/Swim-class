import { Client } from "@notionhq/client";
import type { Subscription, Transaction } from "./types";
import { enrichWithPurpose, mapNotionRow, monthKeyFromIso } from "./transform";

const EXPENSES_DS =
  process.env.NOTION_EXPENSES_DS_ID ??
  "37ec931b-58ff-8095-b451-000bc5560268";
const SUBSCRIPTIONS_DS =
  process.env.NOTION_SUBSCRIPTIONS_DS_ID ??
  "37fc931b-58ff-804d-a43c-000bc5370947";

function textProp(
  props: Record<string, unknown>,
  key: string,
): string {
  const p = props[key] as
    | {
        type?: string;
        title?: { plain_text?: string }[];
        rich_text?: { plain_text?: string }[];
        select?: { name?: string } | null;
      }
    | undefined;
  if (!p) return "";
  if (p.type === "title") {
    return (p.title ?? []).map((t) => t.plain_text ?? "").join("");
  }
  if (p.type === "rich_text") {
    return (p.rich_text ?? []).map((t) => t.plain_text ?? "").join("");
  }
  if (p.type === "select") return p.select?.name ?? "";
  return "";
}

function numberProp(props: Record<string, unknown>, key: string): number {
  const p = props[key] as { number?: number | null } | undefined;
  return Number(p?.number ?? 0);
}

function dateProp(props: Record<string, unknown>, key: string): string {
  const p = props[key] as
    | { date?: { start?: string | null } | null }
    | undefined;
  return p?.date?.start ?? "";
}

function pageToTransaction(page: {
  id: string;
  url: string;
  properties: Record<string, unknown>;
}): Transaction | null {
  const props = page.properties;
  const dateIso = dateProp(props, "Date");
  if (!dateIso) return null;
  const merchant = textProp(props, "Merchant") || textProp(props, "Name");
  return enrichWithPurpose({
    id: page.id.replace(/-/g, ""),
    url: page.url,
    name: textProp(props, "Name"),
    merchant,
    amount: numberProp(props, "Amount"),
    currency: textProp(props, "Currency") || "SGD",
    direction: (textProp(props, "Direction") as "In" | "Out") || "Out",
    source: textProp(props, "Source"),
    transactionType: textProp(props, "Transaction Type"),
    transactionRef: textProp(props, "Transaction Ref"),
    dateIso,
    monthKey: monthKeyFromIso(dateIso),
  });
}

function pageToSubscription(page: {
  id: string;
  url: string;
  properties: Record<string, unknown>;
}): Subscription {
  return {
    id: page.id.replace(/-/g, ""),
    url: page.url,
    name: textProp(page.properties, "Name"),
    amount: numberProp(page.properties, "Number"),
  };
}

async function queryAll(
  notion: Client,
  dataSourceId: string,
): Promise<
  {
    id: string;
    url: string;
    properties: Record<string, unknown>;
  }[]
> {
  const results: {
    id: string;
    url: string;
    properties: Record<string, unknown>;
  }[] = [];
  let cursor: string | undefined;
  do {
    const res = await notion.dataSources.query({
      data_source_id: dataSourceId,
      start_cursor: cursor,
      page_size: 100,
      archive_status: "active",
    });
    for (const page of res.results) {
      if (!("properties" in page)) continue;
      results.push({
        id: page.id,
        url: "url" in page ? String(page.url) : "",
        properties: page.properties as Record<string, unknown>,
      });
    }
    cursor = res.has_more ? (res.next_cursor ?? undefined) : undefined;
  } while (cursor);
  return results;
}

export async function fetchLiveFinance(): Promise<{
  transactions: Transaction[];
  subscriptions: Subscription[];
} | null> {
  const token = process.env.NOTION_TOKEN;
  if (!token) return null;

  const notion = new Client({ auth: token });
  const [expensePages, subPages] = await Promise.all([
    queryAll(notion, EXPENSES_DS),
    queryAll(notion, SUBSCRIPTIONS_DS),
  ]);

  const transactions = expensePages
    .map(pageToTransaction)
    .filter((t): t is Transaction => t !== null);

  const subscriptions = subPages.map(pageToSubscription);
  return { transactions, subscriptions };
}

export function loadSnapshotFinance(): {
  transactions: Transaction[];
  subscriptions: Subscription[];
} {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const snapshot = require("../data/snapshot.json") as {
    transactions: Record<string, unknown>[];
    subscriptions: {
      Name?: string;
      name?: string;
      Number?: number;
      amount?: number;
      url?: string;
    }[];
  };

  const transactions = snapshot.transactions.map((row) => {
    if ("merchant" in row && "dateIso" in row) {
      const t = row as unknown as Transaction;
      return enrichWithPurpose({
        ...t,
        monthKey: t.monthKey || (t.dateIso ? monthKeyFromIso(t.dateIso) : ""),
      });
    }
    return mapNotionRow(row);
  });

  const subscriptions: Subscription[] = snapshot.subscriptions.map((s, i) => ({
    id: String(s.url ?? i),
    url: String(s.url ?? ""),
    name: String(s.Name ?? s.name ?? ""),
    amount: Number(s.Number ?? s.amount ?? 0),
  }));

  return { transactions, subscriptions };
}
