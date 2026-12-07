"use client";

export type PillTone = "neutral" | "success" | "danger" | "warn" | "accent";

const TONE_CLS: Record<PillTone, string> = {
  neutral: "bg-surface-2 text-ink-2",
  success: "bg-[var(--color-success-bg)] text-[var(--color-success)]",
  danger: "bg-[var(--color-danger-bg)] text-[var(--color-danger)]",
  warn: "bg-[var(--color-warn-bg)] text-[var(--color-warn-ink)]",
  accent: "bg-[var(--color-primary-bg)] text-ink",
};

export function StatusPill({ label, tone = "neutral" }: { label: string; tone?: PillTone }) {
  return (
    <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ${TONE_CLS[tone]}`}>
      {label}
    </span>
  );
}

const AVATAR_TINTS = [
  "bg-[var(--color-primary-bg)] text-ink",
  "bg-[var(--color-success-bg)] text-[var(--color-success)]",
  "bg-[var(--color-warn-bg)] text-[var(--color-warn-ink)]",
  "bg-[var(--color-surface-2)] text-ink",
  "bg-[var(--color-accent)]/40 text-ink",
  "bg-[var(--color-danger-bg)] text-[var(--color-danger)]",
];

export function AvatarInitial({ name }: { name: string }) {
  const clean = (name || "?").trim();
  const parts = clean.split(/\s+/);
  const initials = parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}` : clean.slice(0, 2);
  let hash = 0;
  for (let i = 0; i < clean.length; i++) hash = (hash * 31 + clean.charCodeAt(i)) | 0;
  const cls = AVATAR_TINTS[Math.abs(hash) % AVATAR_TINTS.length];
  return (
    <span aria-hidden className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold uppercase ${cls}`}>
      {initials.toUpperCase()}
    </span>
  );
}

export function DeltaChip({
  deltaPct,
  label,
  naReason,
}: {
  deltaPct: number | null;
  label?: string;
  naReason?: string;
}) {
  if (deltaPct === null || Number.isNaN(deltaPct)) {
    return (
      <span
        title={naReason ?? "Periode sebelumnya kosong"}
        className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink-2"
      >
        N/A{naReason ? ` — ${naReason}` : ""}
      </span>
    );
  }
  const up = deltaPct > 0;
  const down = deltaPct < 0;
  const cls = up
    ? "bg-[var(--color-success-bg)] text-[var(--color-success)]"
    : down
      ? "bg-[var(--color-danger-bg)] text-[var(--color-danger)]"
      : "bg-surface-2 text-ink-2";
  const arrow = up ? "▲" : down ? "▼" : "•";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tnum ${cls}`}>
      <span aria-hidden>{arrow}</span>
      <span>{Math.abs(deltaPct).toFixed(1).replace(".", ",")}%</span>
      {label ? <span className="font-medium">{label}</span> : null}
    </span>
  );
}

export function Sparkline({ values, tone = "neutral" }: { values: number[]; tone?: "up" | "down" | "neutral" }) {
  if (values.length < 2) return null;
  const W = 96;
  const H = 28;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * (W - 4) + 2;
      const y = H - 3 - ((v - min) / span) * (H - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const stroke =
    tone === "up" ? "var(--color-success)" : tone === "down" ? "var(--color-danger)" : "var(--chart-2)";
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden className="shrink-0">
      <polyline fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

export function DataBarCell({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (Math.abs(value) / max) * 100)) : 0;
  return (
    <div className="relative flex min-w-[110px] items-center justify-end overflow-hidden rounded-lg px-2 py-1">
      <div
        aria-hidden
        className="absolute inset-y-0 left-0 rounded-lg bg-[var(--chart-3)]/45"
        style={{ width: `${pct.toFixed(1)}%` }}
      />
      <span className="relative z-10 text-xs font-semibold text-ink tnum">{label}</span>
    </div>
  );
}

export function ProgressRow({
  label,
  value,
  max,
  display,
}: {
  label: string;
  value: number;
  max: number;
  display: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="min-w-0 truncate font-medium text-ink" title={label}>{label}</span>
        <span className="shrink-0 font-semibold text-ink-2 tnum">{display}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-[var(--chart-2)]" style={{ width: `${pct.toFixed(1)}%` }} />
      </div>
    </div>
  );
}
