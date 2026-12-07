/**
 * Materi Pusat Belajar (R20_SPEC §(d).2, P3-UI 3.7).
 *
 * Konten di repo (bukan database), dwibahasa WAJIB (`id` + `en`). Progres dibaca/ditulis server
 * lewat `POST /v6/learning/:key` (tabel `learning_progress`, idempoten). Berkas ini adalah DATA —
 * teksnya bukan literal komponen; pemilih bahasa ada di lapisan tampilan (lihat i18n-exempt.json).
 *
 * Kaidah isi: setiap langkah menunjuk rute NYATA (`route`) yang dicek terhadap `feature-registry`;
 * materi untuk rute HIDDEN/NOT_IMPLEMENTED tidak ditampilkan. Angka contoh selalu ditandai
 * "contoh ilustrasi". Fitur pencatatan murni diberi catatan `notDoing`.
 */
import type { ModeTier } from "@/lib/mode-profile";

export type Bilingual = { id: string; en: string };

export type LearnStep = {
  title: Bilingual;
  body: Bilingual;
  /** Rute nyata yang dibuka tombol "Buka fitur" (opsional). */
  route?: string;
  /** Kunci artikel bantuan (opsional). */
  help?: string;
};

export type LearnLesson = {
  key: string;
  area: string;
  tier: ModeTier;
  minutes: number;
  title: Bilingual;
  summary: Bilingual;
  steps: LearnStep[];
  /** Angka ilustrasi (ditandai "contoh ilustrasi" di UI bila dipakai). */
  example?: Bilingual;
  commonMistakes: Bilingual[];
  /** Untuk fitur pencatatan murni: apa yang SENGAJA tidak dilakukan aplikasi. */
  notDoing?: Bilingual;
};

export const LEARN_LESSONS: LearnLesson[] = [
  {
    key: "cash-basics",
    area: "finance",
    tier: "simple",
    minutes: 4,
    title: { id: "Memahami kas vs laba", en: "Cash vs profit" },
    summary: {
      id: "Mengapa saldo kas dan laba bisa berbeda, dan mengapa jurnal adalah sumber tunggal.",
      en: "Why cash and profit differ, and why the journal is the single source.",
    },
    steps: [
      {
        title: { id: "Lihat arus kas", en: "Open the money flow" },
        body: {
          id: "Kas berubah saat uang benar-benar masuk atau keluar; laba berubah saat pendapatan dan beban diakui. Keduanya bukan angka yang sama.",
          en: "Cash moves when money actually arrives or leaves; profit moves when revenue and expenses are recognised. They are not the same number.",
        },
        route: "/finance",
      },
      {
        title: { id: "Bandingkan dengan laporan", en: "Compare with a report" },
        body: {
          id: "Buka Laba Rugi untuk melihat hasil usaha, dan catatan transaksi untuk melihat pergerakan kas.",
          en: "Open Profit & Loss to see the result, and the transaction log to see cash movement.",
        },
        route: "/reports/profit-loss",
      },
    ],
    commonMistakes: [
      {
        id: "Menganggap laba besar berarti kas banyak, padahal faktur belum dibayar.",
        en: "Assuming a big profit means lots of cash, when the invoice is still unpaid.",
      },
    ],
  },
  {
    key: "invoice-flow",
    area: "sales",
    tier: "simple",
    minutes: 5,
    title: { id: "Alur faktur & pembayaran", en: "Invoice and payment flow" },
    summary: {
      id: "Dari faktur terbit hingga pelunasan; nomor tanpa celah dan koreksi lewat pembatalan.",
      en: "From issuing an invoice to settlement; gapless numbers and corrections via void.",
    },
    steps: [
      {
        title: { id: "Terbitkan dokumen bernomor", en: "Issue a numbered document" },
        body: {
          id: "Nomor dialokasikan di transaksi yang sama dengan pembuatan dokumen, jadi tidak ada nomor kembar atau melompat.",
          en: "The number is allocated in the same transaction as the document, so numbers never duplicate or skip.",
        },
        route: "/documents",
      },
      {
        title: { id: "Tandai pelunasan", en: "Record settlement" },
        body: {
          id: "Pembayaran mengurangi piutang; dokumen tidak pernah diedit — koreksi dilakukan dengan membatalkan dan menerbitkan pengganti.",
          en: "Payment reduces receivables; documents are never edited — correct by voiding and issuing a replacement.",
        },
        route: "/documents",
      },
    ],
    commonMistakes: [
      { id: "Mengedit faktur lama alih-alih membuat pembatalan.", en: "Editing an old invoice instead of voiding it." },
    ],
  },
  {
    key: "stock-ledger",
    area: "inventory",
    tier: "simple",
    minutes: 5,
    title: { id: "Ledger stok", en: "Stock ledger" },
    summary: {
      id: "Setiap pergerakan stok punya jejak; penyesuaian tidak menghapus riwayat.",
      en: "Every stock movement leaves a trace; adjustments never erase history.",
    },
    steps: [
      {
        title: { id: "Catat pergerakan", en: "Record a movement" },
        body: {
          id: "Penjualan, penerimaan, dan penyesuaian semuanya menulis ke ledger yang sama sehingga stok dapat ditelusuri.",
          en: "Sales, receipts and adjustments all write to the same ledger so stock can be traced.",
        },
        route: "/products",
      },
      {
        title: { id: "Periksa stok menipis", en: "Check low stock" },
        body: {
          id: "Beranda menandai produk di bawah batas agar cepat ditindaklanjuti.",
          en: "The home page flags products below their threshold so you can act quickly.",
        },
        route: "/dashboard",
      },
    ],
    commonMistakes: [
      { id: "Menimpa jumlah stok langsung tanpa penyesuaian.", en: "Overwriting the stock count directly without an adjustment." },
    ],
  },
  {
    key: "marketplace-fees",
    area: "marketplace",
    tier: "simple",
    minutes: 6,
    title: { id: "Biaya marketplace & settlement", en: "Marketplace fees and settlement" },
    summary: {
      id: "Bruto, biaya platform, dan penerimaan bersih dicatat terpisah agar tidak dihitung dua kali.",
      en: "Gross, platform fee and net receipt are recorded separately to avoid double counting.",
    },
    steps: [
      {
        title: { id: "Impor pesanan & settlement", en: "Import orders and settlement" },
        body: {
          id: "Unggah berkas pesanan dan settlement; keduanya hanya dicatat, tidak membuat jurnal otomatis.",
          en: "Upload the orders and settlement files; both are only recorded, no automatic journal is created.",
        },
        route: "/marketplace",
      },
      {
        title: { id: "Cocokkan dengan bank", en: "Match with the bank" },
        body: {
          id: "Gunakan rekonsiliasi untuk mencocokkan penerimaan bersih dengan mutasi bank.",
          en: "Use reconciliation to match the net receipt with the bank line.",
        },
        route: "/bank",
      },
    ],
    commonMistakes: [
      { id: "Menghitung bruto sebagai pendapatan sekaligus biaya platform sebagai beban ganda.", en: "Counting gross as revenue and the platform fee as a second expense." },
    ],
    notDoing: {
      id: "Aplikasi TIDAK menjurnal pendapatan marketplace secara otomatis; titik pengakuan pendapatan adalah keputusan pemilik/akuntan.",
      en: "The app does NOT post marketplace revenue automatically; the recognition point is the owner's/accountant's decision.",
    },
  },
  {
    key: "personal-separation",
    area: "personal",
    tier: "advanced",
    minutes: 4,
    title: { id: "Memisahkan uang pribadi & bisnis", en: "Separating personal and business money" },
    summary: {
      id: "Ruang data pribadi terpisah; jembatan mencatat modal/prive secara eksplisit.",
      en: "Personal data stays separate; the bridge records capital/drawings explicitly.",
    },
    steps: [
      {
        title: { id: "Buka Ruang Pribadi", en: "Open the personal space" },
        body: {
          id: "Data pribadi tidak pernah tercampur dengan laporan bisnis.",
          en: "Personal data never mixes into business reports.",
        },
        route: "/personal",
      },
      {
        title: { id: "Catat di jembatan", en: "Post to the bridge" },
        body: {
          id: "Pemindahan dana owner dicatat sebagai modal atau prive, bukan pendapatan.",
          en: "Owner transfers are recorded as capital or drawings, not revenue.",
        },
        route: "/bridge",
      },
    ],
    commonMistakes: [
      { id: "Mencatat tarikan owner sebagai penjualan.", en: "Recording an owner withdrawal as a sale." },
    ],
  },
  {
    key: "forecast-reading",
    area: "reports",
    tier: "simple",
    minutes: 5,
    title: { id: "Membaca prakiraan kas", en: "Reading a cash forecast" },
    summary: {
      id: "Proyeksi memakai faktur, tagihan, dan beban aktual — bukan asumsi pertumbuhan.",
      en: "Projections use invoices, bills and actual expenses — not growth assumptions.",
    },
    steps: [
      {
        title: { id: "Baca proyeksi", en: "Read the projection" },
        body: {
          id: "Prakiraan memakai tanggal jatuh tempo nyata dari faktur dan tagihan yang tercatat.",
          en: "The projection uses real due dates from recorded invoices and bills.",
        },
        route: "/forecast",
      },
      {
        title: { id: "Sesuaikan asumsi aturan", en: "Tune the rules" },
        body: {
          id: "Aturan (mis. termin pembayaran) mengubah prakiraan dan dapat diaudit.",
          en: "Rules (e.g. payment terms) change the forecast and are auditable.",
        },
        route: "/settings/rules",
      },
    ],
    commonMistakes: [
      { id: "Menganggap prakiraan sebagai janji, bukan rentang kemungkinan.", en: "Treating the forecast as a promise rather than a range." },
    ],
  },
  {
    key: "import-mapping",
    area: "import",
    tier: "simple",
    minutes: 6,
    title: { id: "Impor & pemetaan kolom", en: "Import and column mapping" },
    summary: {
      id: "Pratinjau kering dulu, peta kolom manual, lalu commit idempoten.",
      en: "Dry-run first, map columns manually, then commit idempotently.",
    },
    steps: [
      {
        title: { id: "Pratinjau kering", en: "Dry run" },
        body: {
          id: "Sistem membaca berkas tanpa menulis apa pun; baris bermasalah ditandai agar dapat diperbaiki di sumbernya.",
          en: "The system reads the file without writing anything; problem rows are flagged so you can fix the source.",
        },
        route: "/import",
      },
      {
        title: { id: "Peta kolom manual", en: "Map columns manually" },
        body: {
          id: "Tidak ada pemetaan header otomatis: Anda memilih kolom sumber untuk setiap field tujuan.",
          en: "There is no automatic header mapping: you choose which source column feeds each target field.",
        },
        route: "/import",
      },
      {
        title: { id: "Commit idempoten", en: "Idempotent commit" },
        body: {
          id: "Mengulang commit dengan kunci sumber yang sama tidak menggandakan baris.",
          en: "Repeating a commit with the same source key does not duplicate rows.",
        },
        route: "/import",
      },
    ],
    commonMistakes: [
      { id: "Commit sebelum memeriksa baris INVALID pada pratinjau.", en: "Committing before reviewing INVALID rows in the preview." },
    ],
    notDoing: {
      id: "Impor hanya MENCATAT; ia tidak membuat jurnal atau mengubah stok secara otomatis.",
      en: "Import only RECORDS; it creates no journal entries and changes no stock automatically.",
    },
  },
  {
    key: "three-reports",
    area: "reports",
    tier: "simple",
    minutes: 5,
    title: { id: "Tiga laporan inti", en: "The three core reports" },
    summary: {
      id: "Laba rugi, arus kas, dan performa marketplace — dari jurnal yang sama.",
      en: "Profit and loss, cash flow, and marketplace performance — from the same journal.",
    },
    steps: [
      {
        title: { id: "Laba rugi", en: "Profit and loss" },
        body: {
          id: "Beban dipisahkan dari kewajiban, dan HPP diperlakukan benar agar laba bukan sekadar selisih kas.",
          en: "Expenses are separated from liabilities, and COGS is handled correctly so profit is more than a cash difference.",
        },
        route: "/reports/profit-loss",
      },
      {
        title: { id: "Arus kas", en: "Cash flow" },
        body: {
          id: "Menelusuri kas masuk dan keluar pada rentang tanggal yang Anda pilih.",
          en: "Traces cash in and out over the date range you choose.",
        },
        route: "/reports/revenue-overview",
      },
    ],
    commonMistakes: [
      { id: "Membaca laporan tanpa memeriksa rentang tanggal.", en: "Reading a report without checking the date range." },
    ],
  },
  {
    key: "export-guardrails",
    area: "export",
    tier: "simple",
    minutes: 5,
    title: { id: "Ekspor & pengamanan angka", en: "Export and number guardrails" },
    summary: {
      id: "Uang diekspor sebagai teks desimal; formula disterilkan; ekspor besar ditolak dengan saran.",
      en: "Money exports as decimal text; formulas are neutralised; oversized exports are declined with advice.",
    },
    steps: [
      {
        title: { id: "Pilih format", en: "Choose a format" },
        body: {
          id: "XLSX, CSV, dan PDF memuat angka yang sama persis dengan yang tampil di layar.",
          en: "XLSX, CSV and PDF carry the same numbers as shown on screen, exactly.",
        },
        route: "/reports/export",
      },
      {
        title: { id: "Baca batas ukuran", en: "Read the size limit" },
        body: {
          id: "Ekspor di atas 50.000 baris ditolak dengan saran memecah periode — bukan hasil setengah jadi.",
          en: "Exports above 50,000 rows are declined with advice to split the period — never a half-finished file.",
        },
        route: "/reports/export",
      },
    ],
    commonMistakes: [
      { id: "Membuka CSV di Excel dan membiarkan angka dibulatkan menjadi ilmiah.", en: "Opening the CSV in Excel and letting values become scientific notation." },
    ],
  },
  {
    key: "vouchers-rules",
    area: "marketing",
    tier: "advanced",
    minutes: 5,
    title: { id: "Voucher & aturan", en: "Vouchers and rules" },
    summary: {
      id: "Kuota voucher dihormati secara atomik; aturan mengubah prakiraan dan dapat diaudit.",
      en: "Voucher quotas are enforced atomically; rules change the forecast and are auditable.",
    },
    steps: [
      {
        title: { id: "Buat voucher berkuota", en: "Create a capped voucher" },
        body: {
          id: "Ketika kuota habis, penukaran berikutnya ditolak tanpa membuat sisa-pakai negatif.",
          en: "When the quota is spent, further redemptions are declined without going negative.",
        },
        route: "/marketing/vouchers",
      },
      {
        title: { id: "Atur aturan", en: "Configure rules" },
        body: {
          id: "Perubahan aturan tercatat dengan aktor dan waktu.",
          en: "Rule changes are recorded with actor and time.",
        },
        route: "/settings/rules",
      },
    ],
    commonMistakes: [
      { id: "Membagikan kode voucher tanpa kuota sehingga melebihi anggaran.", en: "Sharing a voucher code without a cap and overspending." },
    ],
  },
  {
    key: "roles-devices",
    area: "settings",
    tier: "advanced",
    minutes: 5,
    title: { id: "Peran, perangkat, & PIN", en: "Roles, devices and PIN" },
    summary: {
      id: "Setiap anggota punya peran; perangkat baru diberi kode pairing; aplikasi dikunci PIN.",
      en: "Every member has a role; a new device pairs with a code; the app locks with a PIN.",
    },
    steps: [
      {
        title: { id: "Kelola peran", en: "Manage roles" },
        body: {
          id: "Izin ditentukan peran di server, bukan di tampilan; mengubah mode tidak menambah akses.",
          en: "Permissions are decided by role on the server, not in the view; changing mode adds no access.",
        },
        route: "/settings/security",
      },
      {
        title: { id: "Tambah perangkat", en: "Add a device" },
        body: {
          id: "Perangkat digabungkan dengan kode sekali pakai; batas percobaan PIN melindungi dari tebakan.",
          en: "A device pairs with a one-time code; PIN attempt limits protect against guessing.",
        },
        route: "/devices",
      },
    ],
    commonMistakes: [
      { id: "Memberi semua orang peran owner agar cepat.", en: "Giving everyone the owner role for speed." },
    ],
  },
  {
    key: "simple-vs-advanced",
    area: "settings",
    tier: "simple",
    minutes: 3,
    title: { id: "Mode Sederhana vs Lanjutan", en: "Simple vs advanced mode" },
    summary: {
      id: "Mode hanya mengubah tampilan modul; izin dan data tetap sama.",
      en: "Mode only changes which modules are shown; permissions and data stay the same.",
    },
    steps: [
      {
        title: { id: "Beralih mode", en: "Switch mode" },
        body: {
          id: "Mode Sederhana menyembunyikan modul operasional lanjutan dari menu, tetapi tautan langsung tetap bekerja bila izin ada.",
          en: "Simple mode hides advanced operational modules from the menu, but direct links still work if you have permission.",
        },
        route: "/dashboard",
      },
    ],
    commonMistakes: [
      { id: "Mengira mode membatasi data; mode tidak menyentuh data atau izin.", en: "Thinking mode restricts data; it touches neither data nor permissions." },
    ],
  },
  {
    key: "data-backup",
    area: "settings",
    tier: "advanced",
    minutes: 4,
    title: { id: "Cadangan data", en: "Data backup" },
    summary: {
      id: "Cadangan dibuktikan dapat dipulihkan (baris, checksum, dan invarian jurnal sama).",
      en: "A backup is proven recoverable (same rows, checksums and journal invariants).",
    },
    steps: [
      {
        title: { id: "Kenali status layanan", en: "Check service status" },
        body: {
          id: "Halaman status menunjukkan skema siap atau belum — tanpa menampilkan rahasia/DSN.",
          en: "The status page shows whether the schema is ready — without exposing secrets or DSNs.",
        },
        route: "/settings/system-status",
      },
    ],
    commonMistakes: [
      { id: "Menganggap berkas ekspor sebagai pengganti cadangan basis data.", en: "Treating an export file as a database backup." },
    ],
  },
];

export function lessonByKey(key: string): LearnLesson | undefined {
  return LEARN_LESSONS.find((l) => l.key === key);
}

/** Materi yang tampil pada sebuah mode (Mode Sederhana menyembunyikan materi lanjutan). */
export function lessonsInMode(mode: ModeTier): LearnLesson[] {
  return mode === "advanced" ? LEARN_LESSONS : LEARN_LESSONS.filter((l) => l.tier === "simple");
}

/** Total menit materi yang tampil pada sebuah mode. */
export function totalMinutes(mode: ModeTier): number {
  return lessonsInMode(mode).reduce((n, l) => n + l.minutes, 0);
}
