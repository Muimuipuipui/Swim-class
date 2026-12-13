# Mui Lincoln · Cashflow dashboard

Visualization-first month-on-month personal finance dashboard (SGD, Asia/Singapore).

## Data

- **Live:** reads Notion via `NOTION_TOKEN` (Expenses and Income + Fixed Subscriptions).
- **Fallback:** `data/snapshot.json` when the token is unset (local / publish preview).

Duplicate `Transaction Ref` values (including spaced PayNow variants) are collapsed in the dashboard layer. Trashed Notion pages are excluded by the live query (`archive_status: active`).

## Scripts

```bash
npm install
npm run dev    # http://localhost:3000
npm run build
```

## Secrets

Bind `NOTION_TOKEN` for the published app (Cursor Apps → App Secrets). Optional data-source id overrides are documented in `.env.example`.
