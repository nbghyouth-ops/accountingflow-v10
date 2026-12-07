"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Keypad, PinDots } from "@/components/keypad";
import { api } from "@/lib/client";
import { t, type Lang } from "@/lib/i18n";

type Workspace = { id: string; name: string; role: string };

const ROLE_KEY: Record<string, string> = {
  owner: "link.roleOwner",
  manager: "link.roleManager",
  cashier: "link.roleCashier",
  staff: "link.roleStaff",
  viewer: "link.roleViewer",
};

export function DeviceLink({ workspaces, defaultName, initialLang = "id" }: { workspaces: Workspace[]; defaultName: string; initialLang?: Lang }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const [workspaceId, setWorkspaceId] = useState(workspaces[0]?.id ?? "");
  const [deviceName, setDeviceName] = useState(defaultName);
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [stage, setStage] = useState<"pin" | "confirm">("pin");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [newPanel, setNewPanel] = useState(false);

  const L = useCallback((k: string) => t(lang, k), [lang]);
  const active = pinTarget(stage, pin, pin2);
  const setActive = stage === "pin" ? setPin : setPin2;
  const selected = useMemo(() => workspaces.find((w) => w.id === workspaceId) ?? workspaces[0], [workspaces, workspaceId]);

  const digit = useCallback(
    (d: string) => {
      setErr("");
      (stage === "pin" ? setPin : setPin2)((c) => (c.length < 6 ? c + d : c));
    },
    [stage],
  );

  async function submit() {
    setErr("");
    if (!deviceName.trim()) return setErr(L("link.errDeviceName"));
    if (!/^\d{4,6}$/.test(pin)) {
      setStage("pin");
      return setErr(L("link.errPin"));
    }
    if (pin !== pin2) {
      setPin2("");
      setStage("confirm");
      return setErr(L("link.errMismatch"));
    }
    setBusy(true);
    try {
      await api("/device/link", {
        body: { workspaceId: selected.id, deviceName: deviceName.trim(), pin, confirm: pin2 },
      });
      // Navigasi PENUH: server merender aplikasi, layar PIN muncul seperti biasa.
      window.location.replace("/dashboard");
    } catch (e) {
      setErr((e as Error).message);
      setPin("");
      setPin2("");
      setStage("pin");
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-[520px]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <BrandLogo variant="full" size="md" priority />
        <div className="flex items-center gap-1" role="group" aria-label={L("license.langLabel")}>
          {(["id", "en"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              aria-pressed={lang === code}
              className={`min-h-[44px] min-w-[44px] rounded-full px-3 text-xs font-bold ${lang === code ? "bg-[var(--color-action)] text-white" : "bg-white text-ink-2"}`}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[24px] border border-line bg-white p-5 shadow-pop sm:p-7">
        <h1 className="text-[22px] font-extrabold leading-tight tracking-tight text-ink sm:text-[26px]">{L("link.title")}</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--color-body)]">{L("link.calm")}</p>

        <fieldset className="mt-4">
          <legend className="text-[13px] font-semibold text-ink">{L("link.chooseWorkspace")}</legend>
          <div className="mt-2 grid gap-2">
            {workspaces.map((w) => (
              <label
                key={w.id}
                className={`flex min-h-[56px] cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3 ${workspaceId === w.id ? "border-primary-deep bg-primary-bg" : "border-line bg-white"}`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-ink">{w.name}</span>
                  <span className="block text-xs text-ink-2">{L(ROLE_KEY[w.role] ?? "link.roleStaff")}</span>
                </span>
                <input
                  type="radio"
                  name="workspace"
                  value={w.id}
                  checked={workspaceId === w.id}
                  onChange={() => setWorkspaceId(w.id)}
                  className="h-5 w-5 shrink-0"
                />
              </label>
            ))}
          </div>
        </fieldset>

        <label htmlFor="device-name" className="mt-4 block text-[13px] font-semibold text-ink">
          {L("link.deviceName")}
        </label>
        <input
          id="device-name"
          value={deviceName}
          maxLength={40}
          onChange={(e) => setDeviceName(e.target.value)}
          className="field-input mt-1.5 !min-h-[48px]"
          autoComplete="off"
        />
        <p className="mt-1 text-[11px] text-ink-2">{L("link.deviceNameHint")}</p>

        <div className="mt-4 rounded-2xl border border-line bg-[var(--color-surface-2)] p-4 text-center">
          <p className="text-[13px] font-semibold text-ink">{stage === "pin" ? L("link.pinTitle") : L("link.confirmPinTitle")}</p>
          <p className="mb-3 mt-1 text-[11.5px] text-ink-2">{stage === "pin" ? L("link.pinHint") : L("link.confirmPinHint")}</p>
          <PinDots length={Math.max(active.length, 4)} filled={active.length} />
          <div className="mt-4">
            <Keypad
              onDigit={digit}
              onBack={() => setActive((c) => c.slice(0, -1))}
              onClear={() => setActive("")}
              compact
            />
          </div>
        </div>

        <p aria-live="polite" className="mt-2 min-h-[20px] text-[12px] text-[var(--color-danger-error)]">
          {err}
        </p>

        {stage === "pin" ? (
          <button
            type="button"
            onClick={() => {
              setErr("");
              if (!/^\d{4,6}$/.test(pin)) return setErr(L("link.errPin"));
              setStage("confirm");
            }}
            className="mt-1 inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[var(--color-action)] px-5 text-[14px] font-semibold text-white"
          >
            {L("link.next")}
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={submit}
            className="mt-1 inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[var(--color-action)] px-5 text-[14px] font-semibold text-white disabled:opacity-60"
          >
            {busy ? L("link.busy") : L("link.submit")}
          </button>
        )}

        <div className="mt-4 border-t border-divider pt-3">
          {!newPanel ? (
            <button type="button" onClick={() => setNewPanel(true)} className="min-h-[44px] text-[12px] font-medium text-ink-2 underline">
              {L("link.newBusiness")}
            </button>
          ) : (
            <div className="rounded-2xl border border-line bg-[var(--color-surface-2)] p-3">
              <p className="text-[12px] leading-relaxed text-ink">{L("link.newBusinessConfirm")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <a
                  href="/onboarding?new=1"
                  className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--color-action)] px-4 text-[12.5px] font-semibold text-white"
                >
                  {L("link.newBusinessYes")}
                </a>
                <button
                  type="button"
                  onClick={() => setNewPanel(false)}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-line px-4 text-[12.5px] font-semibold text-ink"
                >
                  {L("link.newBusinessCancel")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function pinTarget(stage: "pin" | "confirm", pin: string, pin2: string) {
  return stage === "pin" ? pin : pin2;
}
