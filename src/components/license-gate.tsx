"use client";

import { useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { t, type Lang } from "@/lib/i18n";

const WA = "https://wa.me/628979533344";

function Eye({ off }: { off?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" />
      <circle cx="12" cy="12" r="2.6" />
      {off ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}

function WaIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-1.7-.1a13 13 0 0 1-5.9-5.1c-.4-.7-.7-1.5-.7-2.2 0-.6.3-1.3.8-1.7.2-.2.4-.3.6-.3h.5c.2 0 .4 0 .5.4l.7 1.6c.1.2 0 .4-.1.5l-.4.5c-.1.2-.2.3 0 .6a9 9 0 0 0 3.8 3.2c.3.1.4.1.6-.1l.7-.8c.2-.2.3-.2.6-.1l1.6.8c.3.1.4.2.4.4s0 .8-.1 1.2z" />
    </svg>
  );
}

export function LicenseGate({ email, initialLang = "id" }: { email?: string; initialLang?: Lang }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const setLang = (next: Lang) => setLangState(next);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "rate" | "unavailable" | "empty" | "ok"; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // `preventScroll`: tanpa ini browser menggulir kartu sehingga judul/logo gerbang
    // hilang dari layar saat pertama dibuka (temuan R25-3).
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    // Pembaca layar dan pemeriksa aksesibilitas memakai atribut ini; sebelumnya hanya
    // teks yang berganti bahasa sehingga dokumen tetap menyatakan `lang="id"`.
    document.documentElement.lang = lang;
  }, [lang]);

  const L = (k: string) => t(lang, k);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!password.trim()) {
      setMsg({ kind: "empty", text: L("license.empty") });
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/verify-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
        credentials: "same-origin",
      });
      if (res.ok) {
        setDone(true);
        setMsg({ kind: "ok", text: L("license.verified") });
        setTimeout(() => window.location.replace("/"), 700);
        return;
      }
      if (res.status === 429) setMsg({ kind: "rate", text: L("license.rateLimited") });
      else if (res.status === 503) setMsg({ kind: "unavailable", text: L("license.unavailable") });
      else if (res.status === 403) setMsg({ kind: "unavailable", text: L("license.unavailable") });
      else setMsg({ kind: "error", text: L("license.invalid") });
    } catch {
      setMsg({ kind: "unavailable", text: L("license.unavailable") });
    } finally {
      setBusy(false);
      setPassword("");
      inputRef.current?.focus();
    }
  }

  async function signOut() {
    try {
      await fetch("/api/auth/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    } catch {
      /* keluar bersifat best-effort; server tetap menolak tanpa sesi sah */
    }
    window.location.replace("/sign-in");
  }

  return (
    <div className="w-full min-w-0 max-w-[560px]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <BrandLogo variant="full" size="md" priority />
        <div className="flex items-center gap-1" role="group" aria-label={L("license.langLabel")}>
          {(["id", "en"] as const).map((code) => (
            // BF-171: tautan asli (bukan tombol ber-`type=submit`) supaya pilihan bahasa
            // tetap bekerja bila klik mendarat SEBELUM hidrasi: peramban sendiri memuat
            // `/license-gate?lang=…` dan server merender bahasa itu. Sesudah hidrasi,
            // `preventDefault` mempertahankan perilaku lama tanpa memuat ulang halaman.
            // `role="button"` dipertahankan agar pembaca layar dan uji peran tidak berubah.
            <a
              key={code}
              href={`/license-gate?lang=${code}`}
              role="button"
              aria-pressed={lang === code}
              onClick={(e) => {
                e.preventDefault();
                setLang(code);
              }}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-3 text-xs font-bold ${lang === code ? "bg-[var(--color-action)] text-white" : "bg-white text-ink-2"}`}
            >
              {code.toUpperCase()}
            </a>
          ))}
        </div>
      </div>

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="license-title"
        aria-describedby="license-desc"
        className="max-w-full max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[24px] border border-line bg-white p-5 shadow-pop sm:p-7"
      >
        <h1 id="license-title" className="text-[24px] font-extrabold leading-tight tracking-tight text-ink sm:text-[28px]">
          {L("license.title")}
        </h1>
        <p className="mt-1 text-[14px] font-semibold text-ink">{L("license.subtitle")}</p>
        <p className="mt-0.5 text-[12px] font-medium text-ink-2">{L("license.tagline")}</p>
        {email ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--color-surface-2)] px-3 py-2 text-[11.5px] text-ink-2">
            <span className="min-w-0 flex-1 break-words">
              {L("license.signedInAs")} <strong className="break-all font-semibold text-ink">{email}</strong>
            </span>
            <button type="button" onClick={signOut} className="min-h-[44px] min-w-[44px] px-1 font-semibold text-ink underline">
              {L("license.signOut")}
            </button>
          </div>
        ) : null}

        <p id="license-desc" className="mt-3 text-[13px] leading-relaxed text-[var(--color-body)]">
          {L("license.intro")}
        </p>

        <div className="mt-4 rounded-2xl border border-line bg-[var(--color-surface-2)] p-4">
          <h2 className="text-[13px] font-bold text-ink">🔑 {L("license.infoTitle")}</h2>
          <ul className="mt-2 space-y-1.5 text-[12.5px] leading-relaxed text-ink-2">
            <li>{L("license.info1")}</li>
            <li>{L("license.info2")}</li>
            <li>{L("license.info3")}</li>
          </ul>
        </div>

        <h2 className="mt-4 text-[13px] font-bold text-ink">{L("license.howTitle")}</h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-ink-2">{L("license.how1")}</p>
        <p className="mt-1 text-[12.5px] leading-relaxed text-ink-2">{L("license.how2")}</p>

        <a
          href={WA}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-3 text-center text-[14px] font-bold text-ink"
          style={{ backgroundColor: "var(--color-wa)" }}
        >
          <WaIcon /> {L("license.wa")}
        </a>
        <p className="mt-1 text-center text-[11px] text-ink-2">{L("license.waHours")}</p>

        <div className="my-4 flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-[var(--color-line)]" />
          <span className="text-[11px] font-medium text-ink-2">{L("license.or")}</span>
          <span className="h-px flex-1 bg-[var(--color-line)]" />
        </div>

        <form onSubmit={submit} noValidate>
          <label htmlFor="license-password" className="block text-[13px] font-semibold text-ink">
            {L("license.label")}
          </label>
          <div className="relative mt-1.5">
            <input
              id="license-password"
              ref={inputRef}
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={L("license.placeholder")}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              inputMode="text"
              className="field-input !min-h-[48px] !pr-12"
              aria-describedby="license-msg"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-pressed={show}
              aria-label={show ? L("license.hidePassword") : L("license.showPassword")}
              className="absolute right-0 top-0 grid h-[48px] w-[44px] place-items-center text-ink-2"
            >
              <Eye off={show} />
            </button>
          </div>
          <button
            type="submit"
            disabled={busy || done}
            className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[var(--color-action)] px-5 text-[14px] font-semibold text-white disabled:opacity-60"
          >
            {busy ? L("license.loading") : L("license.submit")}
          </button>
          <p id="license-msg" aria-live="polite" className={`mt-2 min-h-[20px] text-[12px] leading-relaxed ${msg?.kind === "ok" ? "text-[var(--color-ok)]" : "text-[var(--color-danger-error)]"}`}>
            {msg?.text ?? ""}
          </p>
        </form>

        <div className="mt-2 border-t border-divider pt-3 text-center">
          <p className="text-[12px] text-ink-2">{L("license.footerQuestion")}</p>
          <a
            href={WA}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-line px-4 text-[13px] font-semibold text-ink"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="9" cy="20" r="1.4" />
              <circle cx="18" cy="20" r="1.4" />
              <path d="M2 3h3l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.6L21 7H6" />
            </svg>
            {L("license.buy")}
          </a>
          <p className="mt-3 text-[10.5px] leading-relaxed text-ink-2">{L("license.copyright")}</p>
        </div>
      </div>
    </div>
  );
}
