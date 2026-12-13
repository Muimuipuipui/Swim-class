import { NextResponse } from "next/server";
import { fetchLiveFinance, loadSnapshotFinance } from "@/lib/notion";
import { buildDashboard } from "@/lib/transform";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const live = await fetchLiveFinance();
    const { transactions, subscriptions } = live ?? loadSnapshotFinance();
    const payload = buildDashboard(transactions, subscriptions, {
      dataMode: live ? "live" : "snapshot",
    });
    return NextResponse.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to load finance data", detail: message },
      { status: 500 },
    );
  }
}
