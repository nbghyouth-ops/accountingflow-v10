"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { localStore } from "@/lib/local-db/store";

export default function LicenseGatePage() {
  const router = useRouter();
  useEffect(() => {
    void localStore.ensureLoaded().then(() => {
      const hasBiz = localStore.list("businesses", (b) => !b.archived).length > 0;
      router.replace(hasBiz ? "/dashboard" : "/onboarding");
    });
  }, [router]);
  return null;
}
