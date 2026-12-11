import { BUSINESS_NAME } from "../../lib/brand";

// The logo: a sunny tile with a swimmer over two waves.
export default function Brand() {
  return (
    <div className="brand">
      <div className="brand-mark" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#13343B" strokeWidth="2.2" strokeLinecap="round">
          <path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" />
          <path d="M2 20c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" />
          <circle cx="12" cy="7" r="3" />
        </svg>
      </div>
      <div className="brand-name">{BUSINESS_NAME}</div>
    </div>
  );
}
