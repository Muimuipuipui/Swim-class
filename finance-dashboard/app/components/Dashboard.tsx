"use client";

import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardPayload, PurposeHint } from "@/lib/types";

function monthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-SG", {
    timeZone: "Asia/Singapore",
    month: "short",
    year: "numeric",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

function purposeLabel(hint: PurposeHint | undefined | null): string | null {
  if (!hint) return null;
  const map: Record<Exclude<PurposeHint, null>, string> = {
    food: "food",
    drink: "drink",
    transport: "transport",
    haircut: "haircut",
    youtrip_flights: "YouTrip (Korea flights)",
  };
  return map[hint];
}

const SGD = new Intl.NumberFormat("en-SG", {
  style: "currency",
  currency: "SGD",
  maximumFractionDigits: 0,
});

const SGD_FINE = new Intl.NumberFormat("en-SG", {
  style: "currency",
  currency: "SGD",
  minimumFractionDigits: 2,
});

const SOURCE_COLORS = {
  "DBS Email": "#1d6f8a",
  "DBS Transfer": "#c45c26",
  "DBS PayLah": "#2a9d8f",
  Other: "#7a8694",
};

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      <div className="chart-tip-label">{label}</div>
      {payload.map((p) => (
        <div key={p.name} className="chart-tip-row">
          <span style={{ color: p.color }}>{p.name}</span>
          <strong>{SGD_FINE.format(Number(p.value ?? 0))}</strong>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/finance");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as DashboardPayload;
        if (!cancelled) setData(json);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <main className="shell">
        <p className="error-line">Could not load dashboard: {error}</p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="shell">
        <div className="loading-pulse" aria-live="polite">
          Drawing your month-on-month picture…
        </div>
      </main>
    );
  }

  const latest = data.months[data.months.length - 1];
  const prior = data.months[data.months.length - 2];
  const outDelta =
    latest && prior ? latest.out - prior.out : null;
  const merchantMax = Math.max(
    ...data.topMerchants.flatMap((m) => [m.thisMonth, m.priorMonth]),
    1,
  );

  return (
    <main className="shell">
      <div className="atmos" aria-hidden />

      <header className="hero">
        <p className="brand">Mui Lincoln</p>
        <h1 className="hero-title">Cashflow at a glance</h1>
        <p className="hero-sub">
          Month-on-month In &amp; Out · SGD · Asia/Singapore
        </p>
        <div className="hero-meta">
          <span className={`mode-pill mode-${data.dataMode}`}>
            {data.dataMode === "live"
              ? "Live Notion"
              : "Sample snapshot (bind NOTION_TOKEN for live)"}
          </span>
          <span>
            {data.transactionCount} txns
            {data.dedupedCount > 0
              ? ` · ${data.dedupedCount} dupes dropped`
              : ""}
          </span>
        </div>
      </header>

      <section className="kpi-strip" aria-label="Current month summary">
        <div className="kpi reveal">
          <span className="kpi-label">Out · {latest?.label}</span>
          <span className="kpi-value out">{SGD.format(latest?.out ?? 0)}</span>
          {outDelta !== null && (
            <span className={`kpi-delta ${outDelta > 0 ? "up" : "down"}`}>
              {outDelta > 0 ? "+" : ""}
              {SGD.format(outDelta)} vs prior
            </span>
          )}
        </div>
        <div className="kpi reveal delay-1">
          <span className="kpi-label">In · {latest?.label}</span>
          <span className="kpi-value in">{SGD.format(latest?.in ?? 0)}</span>
        </div>
        <div className="kpi reveal delay-2">
          <span className="kpi-label">Net</span>
          <span
            className={`kpi-value ${(latest?.net ?? 0) >= 0 ? "in" : "out"}`}
          >
            {SGD.format(latest?.net ?? 0)}
          </span>
        </div>
      </section>

      <section className="panel reveal delay-1">
        <div className="panel-head">
          <h2>Month-on-month flow</h2>
          <p>Total Out (spend) and In across months</p>
        </div>
        <div className="chart-frame">
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={data.months} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="outFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#c45c26" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#c45c26" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="inFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2a9d8f" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#2a9d8f" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "rgba(240,235,225,0.55)", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                tick={{ fill: "rgba(240,235,225,0.45)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={42}
              />
              <Tooltip content={<ChartTooltip />} />
              <Legend
                wrapperStyle={{ color: "rgba(240,235,225,0.7)", fontSize: 13 }}
              />
              <Area
                type="monotone"
                dataKey="out"
                name="Out"
                stroke="#c45c26"
                fill="url(#outFill)"
                strokeWidth={2.5}
                animationDuration={900}
              />
              <Area
                type="monotone"
                dataKey="in"
                name="In"
                stroke="#2a9d8f"
                fill="url(#inFill)"
                strokeWidth={2.5}
                animationDuration={1100}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="panel reveal delay-2">
        <div className="panel-head">
          <h2>Out by source</h2>
          <p>Stacked month-on-month · Email · Transfer · PayLah</p>
        </div>
        <div className="chart-frame">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.sourceStack} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "rgba(240,235,225,0.55)", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                tick={{ fill: "rgba(240,235,225,0.45)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={42}
              />
              <Tooltip content={<ChartTooltip />} />
              <Legend
                wrapperStyle={{ color: "rgba(240,235,225,0.7)", fontSize: 13 }}
              />
              <Bar
                dataKey="DBS Email"
                stackId="s"
                fill={SOURCE_COLORS["DBS Email"]}
                animationDuration={800}
              />
              <Bar
                dataKey="DBS Transfer"
                stackId="s"
                fill={SOURCE_COLORS["DBS Transfer"]}
                animationDuration={950}
              />
              <Bar
                dataKey="DBS PayLah"
                stackId="s"
                fill={SOURCE_COLORS["DBS PayLah"]}
                radius={[4, 4, 0, 0]}
                animationDuration={1100}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="split">
        <section className="panel reveal">
          <div className="panel-head">
            <h2>Top merchants</h2>
            <p>
              {monthLabel(data.currentMonthKey)} vs{" "}
              {monthLabel(data.priorMonthKey)}
            </p>
          </div>
          <ul className="merchant-list">
            {data.topMerchants.map((m, i) => (
              <li key={m.merchant} style={{ animationDelay: `${i * 40}ms` }}>
                <div className="merchant-row">
                  <span className="merchant-name">{m.merchant}</span>
                  <span className="merchant-amt">
                    {SGD_FINE.format(m.thisMonth)}
                  </span>
                </div>
                <div className="bar-track">
                  <span
                    className="bar-prior"
                    style={{
                      width: `${(m.priorMonth / merchantMax) * 100}%`,
                    }}
                  />
                  <span
                    className="bar-this"
                    style={{
                      width: `${(m.thisMonth / merchantMax) * 100}%`,
                    }}
                  />
                </div>
                <div className="merchant-meta">
                  <span>prior {SGD_FINE.format(m.priorMonth)}</span>
                  <span className={m.delta >= 0 ? "up" : "down"}>
                    {m.delta >= 0 ? "+" : ""}
                    {SGD_FINE.format(m.delta)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel reveal delay-1">
          <div className="panel-head">
            <h2>Fixed subscriptions</h2>
            <p>
              Recurring callout ·{" "}
              {SGD_FINE.format(data.subscriptionMonthlyTotal)} / mo listed
            </p>
          </div>
          <ul className="sub-list">
            {data.subscriptions.map((s) => (
              <li key={s.id}>
                <span>{s.name}</span>
                <strong>{SGD_FINE.format(s.amount)}</strong>
              </li>
            ))}
          </ul>
          <p className="sub-note">
            Tigerbroker S$500 is listed as fixed — treat as intentional capital
            allocation, not everyday spend.
          </p>
        </section>
      </div>

      <section className="panel attention reveal delay-2">
        <div className="panel-head">
          <h2>Needs attention</h2>
          <p>
            Unclear PayLah, missing purpose, anomalies — no invented categories
          </p>
        </div>
        {data.flagged.length === 0 ? (
          <p className="empty-flags">Nothing flagged right now.</p>
        ) : (
          <ul className="flag-list">
            {data.flagged.map((f) => (
              <li key={f.id}>
                <div className="flag-top">
                  <span className="flag-merchant">
                    {f.merchant || "(no merchant)"}
                  </span>
                  <span className="flag-amt">
                    {f.direction === "Out" ? "−" : "+"}
                    {SGD_FINE.format(f.amount)}
                  </span>
                </div>
                <div className="flag-meta">
                  <span>{f.source}</span>
                  <span>{f.transactionType}</span>
                  <span>
                    {formatInSg(f.dateIso)}
                  </span>
                  {purposeLabel(f.purposeHint ?? null) && (
                    <span className="purpose-chip">
                      {purposeLabel(f.purposeHint ?? null)}
                    </span>
                  )}
                </div>
                <p className="flag-note">{f.note}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="foot">
        Sources: Notion Expenses &amp; Income + Fixed Subscriptions · Dupes by
        Transaction Ref collapsed in-dashboard
      </footer>
    </main>
  );
}

function formatInSg(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-SG", {
      timeZone: "Asia/Singapore",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}
