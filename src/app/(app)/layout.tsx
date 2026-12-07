"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { LockProvider, type LockInit } from "@/components/lock-provider";
import { Shell } from "@/components/shell";
import { Loading } from "@/components/ui";
import { localStore } from "@/lib/local-db/store";
import { getActiveBusiness } from "@/lib/engine/context";

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [init, setInit] = useState<LockInit | null>(null);

  useEffect(() => {
    let active = true;
    void localStore.ensureLoaded().then(() => {
      if (!active) return;
      const biz = getActiveBusiness();
      if (!biz) {
        router.replace("/onboarding");
        return;
      }
      const pinHash = localStore.getConfig<string>("pinHash", "");
      setInit({
        businessName: String(biz.name ?? "Workspace"),
        deviceName: localStore.getConfig<string>("deviceName", "Perangkat Ini"),
        operatorName: localStore.getConfig<string>("operatorName", "Pemilik"),
        pinLength: localStore.getConfig<number>("pinLength", 6),
        pinEnabled: Boolean(pinHash),
        accountSwitch: false,
      });
    });
    return () => {
      active = false;
    };
  }, [router]);

  if (!init) {
    return (
      <main className="grid min-h-dvh place-items-center bg-surface">
        <Loading />
      </main>
    );
  }

  return (
    <LockProvider init={init}>
      <Shell authMode="device" emergencyExpiresAt={null}>
        {children}
      </Shell>
    </LockProvider>
  );
}
