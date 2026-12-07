// R29 — BERKAS HASIL (scripts/gen-analytics-shape.mjs). Jangan disunting tangan.
// Bentuk blok "Ringkasan Modul" per scope; dipakai untuk kerangka bertinggi sama.
export type AnalyticsChartShape = { title: string; type: string; series: number; rows: number };
export type AnalyticsShape = {
  kpis: string[];
  charts: AnalyticsChartShape[];
  tables: { title: string; columns: string[] }[];
};

export const ANALYTICS_SHAPE: Record<string, AnalyticsShape> = {
  "finance": {
    "kpis": [
      "Kas & Bank",
      "Pemasukan",
      "Beban",
      "Laba Bersih"
    ],
    "charts": [
      {
        "title": "Pemasukan vs Beban",
        "type": "grouped",
        "series": 2,
        "rows": 0
      },
      {
        "title": "Komposisi beban",
        "type": "donut",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Arus kas bersih per bulan",
        "type": "column",
        "series": 1,
        "rows": 12
      },
      {
        "title": "Pemakaian anggaran bulan ini",
        "type": "gauge",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Arus kas bersih per hari (8 minggu)",
        "type": "heat",
        "series": 1,
        "rows": 1
      },
      {
        "title": "Titik impas (per transaksi penjualan)",
        "type": "breakeven",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Transaksi terbaru",
        "columns": [
          "Tanggal",
          "Nomor",
          "Keterangan",
          "Sumber"
        ]
      },
      {
        "title": "Akun kas & bank",
        "columns": [
          "Akun",
          "Jenis",
          "Saldo"
        ]
      },
      {
        "title": "Menunggu persetujuan",
        "columns": [
          "Tanggal",
          "Jenis",
          "Keterangan",
          "Nilai"
        ]
      }
    ]
  },
  "sales": {
    "kpis": [
      "Penjualan Bruto",
      "Pembayaran Tercatat",
      "Jumlah Faktur",
      "Rata-rata Nilai"
    ],
    "charts": [
      {
        "title": "Penjualan per periode",
        "type": "area",
        "series": 2,
        "rows": 0
      },
      {
        "title": "Penjualan per hari",
        "type": "column",
        "series": 1,
        "rows": 7
      },
      {
        "title": "Penjualan per kanal",
        "type": "donut",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Rasio penagihan faktur",
        "type": "gauge",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Titik impas (per transaksi penjualan)",
        "type": "breakeven",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Faktur terbaru",
        "columns": [
          "Faktur",
          "Klien",
          "Tanggal",
          "Status",
          "Total"
        ]
      },
      {
        "title": "Produk terlaris",
        "columns": [
          "Produk",
          "Jumlah",
          "Nilai"
        ]
      },
      {
        "title": "Klien teratas",
        "columns": [
          "Klien",
          "Faktur",
          "Nilai"
        ]
      }
    ]
  },
  "documents": {
    "kpis": [
      "Dokumen terbit",
      "Dokumen dibatalkan",
      "Total dokumen"
    ],
    "charts": [
      {
        "title": "Dokumen per jenis",
        "type": "grouped",
        "series": 0,
        "rows": 0
      },
      {
        "title": "Status dokumen",
        "type": "donut",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Terbitan terbaru",
        "columns": [
          "Nomor",
          "Jenis",
          "Terbit",
          "Status"
        ]
      },
      {
        "title": "Void / pembalikan",
        "columns": [
          "Nomor",
          "Jenis",
          "Dibatalkan",
          "Alasan"
        ]
      }
    ]
  },
  "bookings": {
    "kpis": [
      "Booking periode",
      "Booking hari ini",
      "Booking mendatang",
      "Booking selesai"
    ],
    "charts": [
      {
        "title": "Booking per periode",
        "type": "column",
        "series": 1,
        "rows": 3
      },
      {
        "title": "Status booking",
        "type": "donut",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Booking mendatang",
        "columns": [
          "Pelanggan",
          "Layanan",
          "Mulai",
          "Status"
        ]
      },
      {
        "title": "Booking tertunda",
        "columns": [
          "Pelanggan",
          "Layanan",
          "Jadwal",
          "Status"
        ]
      }
    ]
  },
  "products": {
    "kpis": [
      "Nilai Persediaan",
      "SKU aktif",
      "Stok menipis",
      "Stok habis"
    ],
    "charts": [
      {
        "title": "Nilai stok per kategori",
        "type": "donut",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Stok masuk vs keluar",
        "type": "area",
        "series": 2,
        "rows": 0
      },
      {
        "title": "SKU dengan stok di atas minimum",
        "type": "gauge",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Pergerakan stok bersih per hari (8 minggu)",
        "type": "heat",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Stok menipis",
        "columns": [
          "Produk",
          "Tersedia",
          "Titik pesan"
        ]
      },
      {
        "title": "Pergerakan terbaru",
        "columns": [
          "Tanggal",
          "Produk",
          "Jenis",
          "Jumlah"
        ]
      },
      {
        "title": "Nilai stok teratas",
        "columns": [
          "Produk",
          "Tersedia",
          "Nilai"
        ]
      }
    ]
  },
  "purchasing": {
    "kpis": [
      "Nilai pembelian",
      "Pesanan pembelian",
      "Utang supplier",
      "Supplier aktif"
    ],
    "charts": [
      {
        "title": "Pembelian per bulan",
        "type": "column",
        "series": 1,
        "rows": 12
      },
      {
        "title": "Status tagihan supplier",
        "type": "donut",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Supplier teratas",
        "type": "hbar",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Tagihan supplier terbayar",
        "type": "gauge",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Umur piutang vs utang usaha",
        "type": "butterfly",
        "series": 1,
        "rows": 5
      }
    ],
    "tables": [
      {
        "title": "Tagihan belum lunas",
        "columns": [
          "Tagihan",
          "Supplier",
          "Status",
          "Sisa"
        ]
      },
      {
        "title": "Pesanan pembelian terbaru",
        "columns": [
          "Nomor",
          "Supplier",
          "Tanggal",
          "Status",
          "Total"
        ]
      },
      {
        "title": "Total per supplier",
        "columns": [
          "Supplier",
          "Tagihan",
          "Nilai"
        ]
      }
    ]
  },
  "suppliers": {
    "kpis": [
      "Jumlah supplier",
      "Supplier aktif",
      "Total tagihan",
      "Belum dibayar"
    ],
    "charts": [
      {
        "title": "Belanja per supplier",
        "type": "hbar",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Pembelian per bulan",
        "type": "area",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Supplier & total pembelian",
        "columns": [
          "Supplier",
          "Tagihan",
          "Nilai"
        ]
      },
      {
        "title": "Supplier aktif",
        "columns": [
          "Supplier",
          "Telepon",
          "Email",
          "Terdaftar"
        ]
      }
    ]
  },
  "crm": {
    "kpis": [
      "Jumlah klien",
      "Klien baru",
      "Piutang berjalan",
      "Klien menunggak"
    ],
    "charts": [
      {
        "title": "Klien baru per periode",
        "type": "column",
        "series": 1,
        "rows": 3
      },
      {
        "title": "Piutang per klien",
        "type": "hbar",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Klien per tipe",
        "type": "donut",
        "series": 1,
        "rows": 1
      }
    ],
    "tables": [
      {
        "title": "Klien teratas",
        "columns": [
          "Klien",
          "Faktur",
          "Nilai"
        ]
      },
      {
        "title": "Klien menunggak",
        "columns": [
          "Klien",
          "Faktur",
          "Piutang"
        ]
      },
      {
        "title": "Aktivitas klien terbaru",
        "columns": [
          "Tanggal",
          "Klien",
          "Jenis",
          "Ringkasan"
        ]
      }
    ]
  },
  "marketplace": {
    "kpis": [
      "Penjualan bruto",
      "Penerimaan bersih",
      "Biaya platform",
      "Jumlah pesanan"
    ],
    "charts": [
      {
        "title": "Pesanan per periode",
        "type": "area",
        "series": 2,
        "rows": 0
      },
      {
        "title": "Pesanan per kanal",
        "type": "donut",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Status pesanan",
        "type": "donut",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Pesanan marketplace terbaru",
        "columns": [
          "Pesanan",
          "Kanal",
          "Tanggal",
          "Status",
          "Bersih"
        ]
      },
      {
        "title": "Ringkasan per kanal",
        "columns": [
          "Kanal",
          "Pesanan",
          "Bruto",
          "Biaya",
          "Bersih"
        ]
      },
      {
        "title": "Settlement",
        "columns": [
          "Kanal",
          "Periode",
          "Status",
          "Bersih"
        ]
      }
    ]
  },
  "sku-mapping": {
    "kpis": [
      "Kanal aktif",
      "Listing marketplace",
      "Listing terpetakan",
      "Produk ber-SKU"
    ],
    "charts": [
      {
        "title": "Listing per kanal",
        "type": "hbar",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Status listing",
        "type": "donut",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "SKU belum terpetakan",
        "columns": [
          "SKU eksternal",
          "Kanal",
          "Produk",
          "Status"
        ]
      },
      {
        "title": "Pemetaan per kanal",
        "columns": [
          "Kanal",
          "Listing",
          "Terpetakan",
          "Cakupan"
        ]
      }
    ]
  },
  "bank": {
    "kpis": [
      "Saldo rekening",
      "Dana masuk",
      "Dana keluar",
      "Baris belum cocok"
    ],
    "charts": [
      {
        "title": "Arus rekening per periode",
        "type": "area",
        "series": 2,
        "rows": 0
      },
      {
        "title": "Baris belum cocok",
        "type": "donut",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Selisih rekonsiliasi",
        "type": "column",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Baris rekening sudah dicocokkan",
        "type": "gauge",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Arus rekening bersih per hari (8 minggu)",
        "type": "heat",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Baris belum cocok",
        "columns": [
          "Tanggal",
          "Keterangan",
          "Arah",
          "Nilai"
        ]
      },
      {
        "title": "Rekonsiliasi terbaru",
        "columns": [
          "Akun",
          "Tanggal",
          "Status",
          "Selisih"
        ]
      }
    ]
  },
  "storefront": {
    "kpis": [
      "Storefront",
      "Tayang",
      "Produk tayang",
      "Permintaan penawaran"
    ],
    "charts": [
      {
        "title": "Produk tayang per kanal",
        "type": "hbar",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Status permintaan",
        "type": "donut",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Produk tayang",
        "columns": [
          "Produk",
          "Kanal",
          "SKU",
          "Harga",
          "Status"
        ]
      },
      {
        "title": "Permintaan penawaran terbaru",
        "columns": [
          "Nomor",
          "Judul",
          "Tenggat",
          "Status"
        ]
      }
    ]
  },
  "rfq": {
    "kpis": [
      "Permintaan periode",
      "Nilai penawaran",
      "Penawaran diterima",
      "Tingkat penerimaan"
    ],
    "charts": [
      {
        "title": "Permintaan per periode",
        "type": "column",
        "series": 1,
        "rows": 3
      },
      {
        "title": "Status permintaan",
        "type": "donut",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Permintaan terbaru",
        "columns": [
          "Nomor",
          "Judul",
          "Tenggat",
          "Status"
        ]
      },
      {
        "title": "Penawaran masuk",
        "columns": [
          "Permintaan",
          "Nilai",
          "Berlaku s.d.",
          "Status"
        ]
      }
    ]
  },
  "hr": {
    "kpis": [
      "Karyawan",
      "Karyawan aktif",
      "Payroll bersih",
      "Kehadiran"
    ],
    "charts": [
      {
        "title": "Karyawan per departemen",
        "type": "donut",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Payroll per bulan",
        "type": "column",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Absensi per status",
        "type": "donut",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Karyawan",
        "columns": [
          "Nama",
          "Jabatan",
          "Departemen",
          "Status",
          "Gaji"
        ]
      },
      {
        "title": "Payroll terbaru",
        "columns": [
          "Periode",
          "Status",
          "Bruto",
          "Bersih"
        ]
      }
    ]
  },
  "tasks": {
    "kpis": [
      "Tugas terbuka",
      "Tugas terlambat",
      "Tugas selesai",
      "Tingkat selesai"
    ],
    "charts": [
      {
        "title": "Tugas per status",
        "type": "donut",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Tugas per penanggung jawab",
        "type": "hbar",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Tugas terlambat",
        "columns": [
          "Tugas",
          "Prioritas",
          "Tenggat",
          "Penanggung jawab"
        ]
      },
      {
        "title": "Tugas terbaru",
        "columns": [
          "Tugas",
          "Status",
          "Tenggat",
          "Penanggung jawab"
        ]
      }
    ]
  },
  "operations": {
    "kpis": [
      "Catatan periode",
      "Catatan bermasalah",
      "Perangkat aktif",
      "Akses aktif"
    ],
    "charts": [
      {
        "title": "Catatan per jenis",
        "type": "donut",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Catatan per periode",
        "type": "column",
        "series": 1,
        "rows": 3
      }
    ],
    "tables": [
      {
        "title": "Catatan operasional terbaru",
        "columns": [
          "Waktu",
          "Jenis",
          "Judul",
          "Status"
        ]
      },
      {
        "title": "Ringkasan per jenis",
        "columns": [
          "Jenis",
          "Jumlah",
          "Terakhir"
        ]
      }
    ]
  },
  "marketing": {
    "kpis": [
      "Kampanye",
      "Kampanye aktif",
      "Anggaran periode",
      "Kanal terpakai"
    ],
    "charts": [
      {
        "title": "Anggaran per kanal",
        "type": "donut",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Kampanye per status",
        "type": "donut",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Kampanye",
        "columns": [
          "Nama",
          "Kanal",
          "Status",
          "Anggaran"
        ]
      },
      {
        "title": "Kampanye aktif",
        "columns": [
          "Nama",
          "Kanal",
          "Mulai",
          "Selesai",
          "Anggaran"
        ]
      }
    ]
  },
  "vouchers": {
    "kpis": [
      "Voucher aktif",
      "Pemakaian periode",
      "Diskon diberikan",
      "Total terpakai"
    ],
    "charts": [
      {
        "title": "Pemakaian per periode",
        "type": "column",
        "series": 1,
        "rows": 3
      },
      {
        "title": "Voucher per jenis",
        "type": "donut",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Voucher teratas",
        "type": "hbar",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Voucher",
        "columns": [
          "Kode",
          "Jenis",
          "Berlaku s.d.",
          "Terpakai",
          "Kuota",
          "Status"
        ]
      },
      {
        "title": "Pemakaian voucher",
        "columns": [
          "Tanggal",
          "Kode",
          "Sebelum",
          "Diskon"
        ]
      }
    ]
  },
  "projects": {
    "kpis": [
      "Proyek",
      "Proyek aktif",
      "Anggaran aktif",
      "Progres rata-rata"
    ],
    "charts": [
      {
        "title": "Progres per proyek",
        "type": "hbar",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Proyek per status",
        "type": "donut",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Proyek aktif",
        "columns": [
          "Proyek",
          "Klien",
          "Progres",
          "Anggaran"
        ]
      },
      {
        "title": "Anggaran vs realisasi",
        "columns": [
          "Proyek",
          "Anggaran",
          "Realisasi",
          "Sisa"
        ]
      }
    ]
  },
  "assets": {
    "kpis": [
      "Jumlah aset",
      "Nilai perolehan",
      "Penyusutan per bulan",
      "Aset aktif"
    ],
    "charts": [
      {
        "title": "Aset per kategori",
        "type": "donut",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Penyusutan per bulan",
        "type": "column",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Aset",
        "columns": [
          "Kode",
          "Nama",
          "Kategori",
          "Perolehan",
          "Biaya",
          "Status"
        ]
      },
      {
        "title": "Penyusutan bulanan",
        "columns": [
          "Aset",
          "Kategori",
          "Biaya",
          "Penyusutan/bln"
        ]
      }
    ]
  },
  "personal": {
    "kpis": [
      "Pengeluaran",
      "Pemasukan",
      "Arus kas pribadi",
      "Dana terkumpul"
    ],
    "charts": [
      {
        "title": "Pengeluaran per periode",
        "type": "area",
        "series": 2,
        "rows": 0
      },
      {
        "title": "Pengeluaran per kategori",
        "type": "donut",
        "series": 1,
        "rows": 0
      },
      {
        "title": "Anggaran vs realisasi",
        "type": "butterfly",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Transaksi pribadi",
        "columns": [
          "Tanggal",
          "Jenis",
          "Kategori",
          "Nilai",
          "Catatan"
        ]
      },
      {
        "title": "Anggaran pribadi",
        "columns": [
          "Bulan",
          "Kategori",
          "Anggaran"
        ]
      },
      {
        "title": "Tujuan pribadi",
        "columns": [
          "Tujuan",
          "Target",
          "Terkumpul",
          "Target tanggal",
          "Status"
        ]
      }
    ]
  },
  "bridge": {
    "kpis": [
      "Posting",
      "Nilai dipindahkan",
      "Pemetaan dipakai",
      "Pemetaan aktif"
    ],
    "charts": [
      {
        "title": "Posting per periode",
        "type": "column",
        "series": 1,
        "rows": 3
      },
      {
        "title": "Nilai per pemetaan",
        "type": "hbar",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Posting jembatan",
        "columns": [
          "Tanggal",
          "Pemetaan",
          "Arah",
          "Nilai",
          "Catatan"
        ]
      },
      {
        "title": "Total per pemetaan",
        "columns": [
          "Pemetaan",
          "Arah",
          "Transaksi",
          "Nilai"
        ]
      }
    ]
  },
  "reports": {
    "kpis": [
      "Pemasukan",
      "Beban",
      "Laba Bersih",
      "Kas & Bank"
    ],
    "charts": [
      {
        "title": "Ringkasan bulanan",
        "type": "grouped",
        "series": 2,
        "rows": 0
      },
      {
        "title": "Saldo akun terbesar",
        "type": "hbar",
        "series": 1,
        "rows": 2
      }
    ],
    "tables": [
      {
        "title": "Saldo akun",
        "columns": [
          "Kode",
          "Akun",
          "Tipe",
          "Debit",
          "Kredit",
          "Saldo"
        ]
      },
      {
        "title": "Ringkasan bulanan",
        "columns": [
          "Bulan",
          "Pendapatan",
          "Beban",
          "Laba"
        ]
      }
    ]
  },
  "forecast": {
    "kpis": [
      "Kas saat ini",
      "Rata-rata arus bulanan",
      "Proyeksi bulan depan",
      "Perkiraan bertahan"
    ],
    "charts": [
      {
        "title": "Arus kas bersih per bulan",
        "type": "column",
        "series": 1,
        "rows": 12
      },
      {
        "title": "Jembatan kas",
        "type": "waterfall",
        "series": 1,
        "rows": 4
      }
    ],
    "tables": [
      {
        "title": "Penerimaan terjadwal",
        "columns": [
          "Faktur",
          "Klien",
          "Jatuh tempo",
          "Sisa"
        ]
      },
      {
        "title": "Pengeluaran tercatat",
        "columns": [
          "Tagihan",
          "Supplier",
          "Status",
          "Sisa"
        ]
      }
    ]
  },
  "bi": {
    "kpis": [
      "Ekspor periode",
      "Ekspor selesai",
      "Ekspor gagal",
      "Tingkat keberhasilan"
    ],
    "charts": [
      {
        "title": "Ekspor per periode",
        "type": "column",
        "series": 1,
        "rows": 3
      },
      {
        "title": "Ekspor per jenis",
        "type": "donut",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Riwayat ekspor",
        "columns": [
          "Tanggal",
          "Jenis",
          "Format",
          "Status",
          "Ukuran"
        ]
      },
      {
        "title": "Ekspor per jenis",
        "columns": [
          "Jenis",
          "Jumlah",
          "Terakhir"
        ]
      }
    ]
  },
  "import": {
    "kpis": [
      "Impor periode",
      "Baris masuk",
      "Baris ditolak",
      "Tingkat valid"
    ],
    "charts": [
      {
        "title": "Impor per periode",
        "type": "column",
        "series": 1,
        "rows": 3
      },
      {
        "title": "Impor per status",
        "type": "donut",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Riwayat impor",
        "columns": [
          "Tanggal",
          "Jenis",
          "Status",
          "Baris",
          "Masuk",
          "Ditolak"
        ]
      },
      {
        "title": "Impor dengan baris ditolak",
        "columns": [
          "Tanggal",
          "Jenis",
          "Berkas",
          "Ditolak",
          "Duplikat"
        ]
      }
    ]
  },
  "devices": {
    "kpis": [
      "Perangkat terdaftar",
      "Perangkat aktif",
      "Perangkat dicabut",
      "Peristiwa keamanan"
    ],
    "charts": [
      {
        "title": "Perangkat per status",
        "type": "donut",
        "series": 1,
        "rows": 2
      },
      {
        "title": "Peristiwa keamanan",
        "type": "area",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Perangkat",
        "columns": [
          "Perangkat",
          "Operator",
          "Peran",
          "Status",
          "Terakhir aktif"
        ]
      },
      {
        "title": "Riwayat keamanan",
        "columns": [
          "Waktu",
          "Aksi",
          "Operator",
          "Objek"
        ]
      }
    ]
  },
  "rules": {
    "kpis": [
      "Prakiraan kas (minggu)",
      "Ambang stok menipis",
      "Jatuh tempo faktur (hari)",
      "Terakhir diperbarui"
    ],
    "charts": [
      {
        "title": "Perubahan aturan",
        "type": "column",
        "series": 1,
        "rows": 3
      },
      {
        "title": "Nilai aturan aktif",
        "type": "hbar",
        "series": 1,
        "rows": 0
      }
    ],
    "tables": [
      {
        "title": "Aturan aktif",
        "columns": [
          "Aturan",
          "Nilai",
          "Diperbarui"
        ]
      },
      {
        "title": "Perubahan aturan",
        "columns": [
          "Waktu",
          "Oleh",
          "Aksi"
        ]
      }
    ]
  }
};
