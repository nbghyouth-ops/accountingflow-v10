import { localStore } from "../local-db/store";
import { HttpError } from "./context";
import { analyticsRoutes } from "./routes-analytics";
import { coreRoutes, type EngineRoute } from "./routes-core";
import { exportRoutes, type BlobResponse } from "./routes-exports";
import { financeRoutes } from "./routes-finance";
import { resourceRoutes } from "./routes-resources";
import { salesRoutes } from "./routes-sales";
import { v6Routes } from "./routes-v6";

const ALL_ROUTES: EngineRoute[] = [
  ...coreRoutes,
  ...financeRoutes,
  ...salesRoutes,
  ...resourceRoutes,
  ...v6Routes,
  ...analyticsRoutes,
  ...exportRoutes,
];

function matchPattern(pattern: string, pathname: string): Record<string, string> | null {
  const pParts = pattern.split("/").filter(Boolean);
  const aParts = pathname.split("/").filter(Boolean);
  if (pParts.length !== aParts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < pParts.length; i++) {
    const pp = pParts[i];
    const ap = aParts[i];
    if (pp.startsWith(":")) {
      params[pp.slice(1)] = decodeURIComponent(ap);
    } else if (pp !== ap) {
      return null;
    }
  }
  return params;
}

export async function dispatchLocalApi(
  method: string,
  pathWithQuery: string,
  body?: unknown,
): Promise<any> {
  await localStore.ensureLoaded();
  const [rawPath, rawQs = ""] = pathWithQuery.split("?");
  const pathname = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  const query = new URLSearchParams(rawQs);
  const upperMethod = method.toUpperCase();

  // First try exact non-param routes, then param routes
  const exact = ALL_ROUTES.find((rt) => rt.method === upperMethod && !rt.pattern.includes(":") && rt.pattern === pathname);
  if (exact) {
    return exact.handler({ method: upperMethod, path: pathname, params: {}, query, body });
  }

  for (const rt of ALL_ROUTES) {
    if (rt.method !== upperMethod) continue;
    const params = matchPattern(rt.pattern, pathname);
    if (params) {
      return rt.handler({ method: upperMethod, path: pathname, params, query, body });
    }
  }

  throw new HttpError(404, `Endpoint ${upperMethod} ${pathname} tidak ditemukan.`, "not_found");
}

export type { BlobResponse };
export { HttpError };
