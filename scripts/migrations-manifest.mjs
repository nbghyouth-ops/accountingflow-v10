export const CANONICAL_MIGRATIONS = [
  {
    id: "0000_baseline",
    legacyId: "drizzle/migrations/0000_baseline.sql",
    path: "drizzle/migrations/0000_baseline.sql",
  },
  {
    id: "001_integrity",
    legacyId: "scripts/sql/001_integrity.sql",
    path: "scripts/sql/001_integrity.sql",
  },
  {
    id: "002_rls_and_tenant_fk",
    legacyId: "scripts/sql/002_rls_and_tenant_fk.sql",
    path: "scripts/sql/002_rls_and_tenant_fk.sql",
  },
  {
    id: "003_features_and_exports",
    legacyId: "scripts/sql/003_features_and_exports.sql",
    path: "scripts/sql/003_features_and_exports.sql",
  },
  {
    id: "004_prd_157_modules",
    legacyId: "scripts/sql/004_prd_157_modules.sql",
    path: "scripts/sql/004_prd_157_modules.sql",
  },
  {
    id: "005_remediation_hardening",
    legacyId: "scripts/sql/005_remediation_hardening.sql",
    path: "scripts/sql/005_remediation_hardening.sql",
  },
  {
    id: "006_auth_identity",
    legacyId: "scripts/sql/006_auth_identity.sql",
    path: "scripts/sql/006_auth_identity.sql",
  },
  {
    id: "007_depreciation_journal",
    legacyId: "scripts/sql/007_depreciation_journal.sql",
    path: "scripts/sql/007_depreciation_journal.sql",
  },
  {
    id: "008_payroll_server_side",
    legacyId: "scripts/sql/008_payroll_server_side.sql",
    path: "scripts/sql/008_payroll_server_side.sql",
  },
  {
    id: "009_export_lifecycle",
    legacyId: "scripts/sql/009_export_lifecycle.sql",
    path: "scripts/sql/009_export_lifecycle.sql",
  },
  {
    id: "010_auth_rate_limits",
    legacyId: "scripts/sql/010_auth_rate_limits.sql",
    path: "scripts/sql/010_auth_rate_limits.sql",
  },
  {
    id: "011_fallback_resilience",
    legacyId: "scripts/sql/011_fallback_resilience.sql",
    path: "scripts/sql/011_fallback_resilience.sql",
  },
  {
    id: "012_pairing_claim_context",
    legacyId: "scripts/sql/012_pairing_claim_context.sql",
    path: "scripts/sql/012_pairing_claim_context.sql",
  },
  {
    id: "013_v6_business_flow",
    legacyId: "scripts/sql/013_v6_business_flow.sql",
    path: "scripts/sql/013_v6_business_flow.sql",
  },
  {
    id: "014_user_locale",
    legacyId: "scripts/sql/014_user_locale.sql",
    path: "scripts/sql/014_user_locale.sql",
  },
  {
    id: "015_personal_dual_rls",
    legacyId: "scripts/sql/015_personal_dual_rls.sql",
    path: "scripts/sql/015_personal_dual_rls.sql",
  },
  {
    id: "016_marketplace_credentials",
    legacyId: "scripts/sql/016_marketplace_credentials.sql",
    path: "scripts/sql/016_marketplace_credentials.sql",
  },
  {
    id: "017_nopay_record_only",
    legacyId: "scripts/sql/017_nopay_record_only.sql",
    path: "scripts/sql/017_nopay_record_only.sql",
  },
  {
    id: "018_import_recording",
    legacyId: "scripts/sql/018_import_recording.sql",
    path: "scripts/sql/018_import_recording.sql",
  },
  {
    id: "019_import_mapping_profiles",
    legacyId: "scripts/sql/019_import_mapping_profiles.sql",
    path: "scripts/sql/019_import_mapping_profiles.sql",
  },
  {
    id: "020_drop_import_file_digest",
    legacyId: "scripts/sql/020_drop_import_file_digest.sql",
    path: "scripts/sql/020_drop_import_file_digest.sql",
  },
  {
    id: "021_marketplace_bank_settlement",
    legacyId: "scripts/sql/021_marketplace_bank_settlement.sql",
    path: "scripts/sql/021_marketplace_bank_settlement.sql",
  },
  {
    id: "022_import_jobs",
    legacyId: "scripts/sql/022_import_jobs.sql",
    path: "scripts/sql/022_import_jobs.sql",
  },
  {
    id: "023_import_job_totals",
    legacyId: "scripts/sql/023_import_job_totals.sql",
    path: "scripts/sql/023_import_job_totals.sql",
  },
  {
    id: "024_import_job_file_encoding",
    legacyId: "scripts/sql/024_import_job_file_encoding.sql",
    path: "scripts/sql/024_import_job_file_encoding.sql",
  },
  {
    id: "025_export_report_kind",
    legacyId: "scripts/sql/025_export_report_kind.sql",
    path: "scripts/sql/025_export_report_kind.sql",
  },
  {
    id: "026_vouchers_suppliers_rules",
    legacyId: "scripts/sql/026_vouchers_suppliers_rules.sql",
    path: "scripts/sql/026_vouchers_suppliers_rules.sql",
  },
  {
    id: "027_documents",
    legacyId: "scripts/sql/027_documents.sql",
    path: "scripts/sql/027_documents.sql",
  },
  {
    id: "028_r20_runtime_grants",
    legacyId: "scripts/sql/028_r20_runtime_grants.sql",
    path: "scripts/sql/028_r20_runtime_grants.sql",
  },
  {
    id: "029_r20_runtime_grants_ops",
    legacyId: "scripts/sql/029_r20_runtime_grants_ops.sql",
    path: "scripts/sql/029_r20_runtime_grants_ops.sql",
  },
  {
    id: "030_r20_runtime_grants_full",
    legacyId: "scripts/sql/030_r20_runtime_grants_full.sql",
    path: "scripts/sql/030_r20_runtime_grants_full.sql",
  },
  {
    id: "031_r20_device_scope",
    legacyId: "scripts/sql/031_r20_device_scope.sql",
    path: "scripts/sql/031_r20_device_scope.sql",
  },
  {
    id: "032_r20_journal_reversal_update",
    legacyId: "scripts/sql/032_r20_journal_reversal_update.sql",
    path: "scripts/sql/032_r20_journal_reversal_update.sql",
  },
  {
    id: "033_r20_auth_events_account_scope",
    legacyId: "scripts/sql/033_r20_auth_events_account_scope.sql",
    path: "scripts/sql/033_r20_auth_events_account_scope.sql",
  },
  {
    id: "034_r20_public_storefront",
    legacyId: "scripts/sql/034_r20_public_storefront.sql",
    path: "scripts/sql/034_r20_public_storefront.sql",
  },
  {
    id: "035_r20_import_uploads",
    legacyId: "scripts/sql/035_r20_import_uploads.sql",
    path: "scripts/sql/035_r20_import_uploads.sql",
  },
  {
    id: "036_r20_composite_tenant_fks",
    legacyId: "scripts/sql/036_r20_composite_tenant_fks.sql",
    path: "scripts/sql/036_r20_composite_tenant_fks.sql",
  },
  {
    id: "037_r20_companion_tables",
    legacyId: "scripts/sql/037_r20_companion_tables.sql",
    path: "scripts/sql/037_r20_companion_tables.sql",
  },
  {
    id: "038_license_gate",
    legacyId: "scripts/sql/038_license_gate.sql",
    path: "scripts/sql/038_license_gate.sql",
  },
  {
    id: "039_r26_dashboard",
    legacyId: "scripts/sql/039_r26_dashboard.sql",
    path: "scripts/sql/039_r26_dashboard.sql",
  },
  {
    id: "040_r27_dashboard_indexes",
    legacyId: "scripts/sql/040_r27_dashboard_indexes.sql",
    path: "scripts/sql/040_r27_dashboard_indexes.sql",
  },
  {
    id: "041_r29_cost_behavior",
    legacyId: "scripts/sql/041_r29_cost_behavior.sql",
    path: "scripts/sql/041_r29_cost_behavior.sql",
  },
  {
    id: "042_r29_scale_indexes",
    legacyId: "scripts/sql/042_r29_scale_indexes.sql",
    path: "scripts/sql/042_r29_scale_indexes.sql",
  },
  {
    id: "043_r30_preferences",
    legacyId: "scripts/sql/043_r30_preferences.sql",
    path: "scripts/sql/043_r30_preferences.sql",
  },
  {
    id: "044_r30_analytics_indexes",
    legacyId: "scripts/sql/044_r30_analytics_indexes.sql",
    path: "scripts/sql/044_r30_analytics_indexes.sql",
  },
];
