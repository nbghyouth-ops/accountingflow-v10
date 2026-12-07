/**
 * Peta cakupan analitik → izin baca (satu sumber untuk server & klien).
 *
 * Server memakainya di `assertScopeAccess`; klien (kartu ringkasan modul) memakainya
 * untuk TIDAK mengirim permintaan yang pasti ditolak 403 bagi peran tanpa izin modul.
 * Tanpa modul ini peta yang sama harus disalin di dua tempat dan mudah menyimpang.
 */
import { can, type Permission } from "./permissions";

export type AnalyticsScope =
  | "finance"
  | "sales"
  | "documents"
  | "bookings"
  | "products"
  | "purchasing"
  | "suppliers"
  | "crm"
  | "marketplace"
  | "sku-mapping"
  | "bank"
  | "storefront"
  | "rfq"
  | "hr"
  | "tasks"
  | "operations"
  | "marketing"
  | "vouchers"
  | "projects"
  | "assets"
  | "personal"
  | "bridge"
  | "reports"
  | "forecast"
  | "bi"
  | "import"
  | "devices"
  | "rules";

export const ANALYTICS_SCOPE_PERM: Record<AnalyticsScope, Permission> = {
  finance: "finance:read",
  sales: "sales:read",
  documents: "sales:read",
  bookings: "booking:read",
  products: "inventory:read",
  purchasing: "purchasing:read",
  suppliers: "purchasing:read",
  crm: "crm:read",
  marketplace: "marketplace:read",
  "sku-mapping": "marketplace:read",
  bank: "finance:read",
  storefront: "storefront:read",
  rfq: "rfq:read",
  hr: "hr:read",
  tasks: "tasks:read",
  operations: "ops:read",
  marketing: "marketing:read",
  vouchers: "marketing:read",
  projects: "projects:read",
  assets: "assets:read",
  personal: "personal:read",
  bridge: "bridge:read",
  reports: "reports:read",
  forecast: "forecast:read",
  bi: "bi:read",
  import: "import:read",
  devices: "devices:read",
  rules: "settings:read",
};

/** Cakupan yang boleh dibaca peran ini (dipakai UI untuk menampilkan empty state izin). */
export function canReadScope(role: string, scope: AnalyticsScope): boolean {
  const perm = ANALYTICS_SCOPE_PERM[scope];
  return perm ? can(role, perm) : false;
}
