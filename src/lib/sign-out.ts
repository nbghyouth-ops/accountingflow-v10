"use client";

import { invalidateApiCache } from "@/lib/client";

export function clearTabCaches(): void {
  invalidateApiCache();
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith("bf:")) sessionStorage.removeItem(key);
    }
  } catch {
    /* sessionStorage tidak tersedia */
  }
}

export async function signOut(to = "/sign-in"): Promise<void> {
  clearTabCaches();
  window.location.assign(to);
}
