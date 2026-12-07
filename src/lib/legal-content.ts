/**
 * D-R27-2 · Isi halaman legal PUBLIK & statis (Syarat Layanan, Kebijakan Privasi).
 *
 * Mengapa berkas terpisah dari halaman: teks hukum panjang, harus dibaca dua bahasa
 * (id/en), dan tidak boleh bercampur dengan logika halaman. Setiap butir ditulis jujur
 * sesuai kemampuan aplikasi hari ini (record-only: tidak memproses pembayaran, tidak
 * menjual data, tidak ada pelacak pihak ketiga).
 *
 * Bahasa ditentukan per permintaan dari `Accept-Language` di halaman `src/app/legal/`,
 * bukan lewat kamus `tr()` — halaman publik di luar shell dirender server tanpa konteks
 * bahasa pengguna.
 */
export type LegalLang = "id" | "en";
export type LegalSection = { heading: string; body: string[] };
export type LegalBlock = { heading: string; body: string[] };

export const LEGAL_UPDATED: Record<LegalLang, string> = {
  id: "28 November 2026",
  en: "28 November 2026",
};

/** Kontak resmi: nomor WhatsApp yang sama dengan layar gerbang lisensi. */
export const LEGAL_CONTACT_WHATSAPP = "https://wa.me/628979533344";

/**
 * Bahasa halaman legal dari `Accept-Language` peramban (halaman publik tanpa konteks
 * pengguna). Hanya `id`/`en` yang dikenali; selain itu memakai `id`.
 */
export function legalLangFrom(header: string | null | undefined): LegalLang {
  const first = (header ?? "")
    .split(",")
    .map((part) => part.trim().split(";")[0].toLowerCase())
    .find((tag) => tag.startsWith("id") || tag.startsWith("en"));
  return first?.startsWith("en") ? "en" : "id";
}

export const LEGAL_TERMS: Record<LegalLang, LegalSection[]> = {
  id: [
    {
      heading: "1. Penerimaan ketentuan",
      body: [
        "Dengan membuat akun, memasukkan password lisensi, atau memasang perangkat kasir, Anda menyatakan telah membaca dan menyetujui ketentuan ini. Bila Anda tidak menyetujuinya, mohon jangan menggunakan aplikasi.",
      ],
    },
    {
      heading: "2. Apa yang Accounting Flow lakukan",
      body: [
        "Accounting Flow adalah aplikasi PENCATATAN dan pembukuan untuk usaha mikro, kecil, dan menengah: penjualan, pembelian, stok, kas, jurnal, laporan, dan dokumen bernomor.",
        "Accounting Flow tidak memproses pembayaran, tidak menyimpan data kartu, tidak menerima dana, dan tidak menjadi pihak dalam transaksi pembayaran antara Anda dan pembeli Anda. Semua angka yang tersimpan adalah hasil pencatatan oleh Anda.",
      ],
    },
    {
      heading: "3. Akun, lisensi, dan perangkat",
      body: [
        "Satu password lisensi digunakan bersama oleh pemilik aplikasi ini. Setiap akun memasukkannya satu kali dan aktivasi tersimpan di server.",
        "Perangkat kasir atau staf dipasangkan memakai kode sekali-pakai yang diterbitkan akun berlisensi. Perangkat hasil pemasangan bekerja atas izin pemilik yang menerbitkan kodenya dan kehilangan akses bila izin itu dicabut.",
        "Anda bertanggung jawab menjaga kerahasiaan password lisensi, akun Google, dan PIN perangkat, serta bertanggung jawab atas semua pencatatan yang dilakukan dari akun atau perangkat Anda.",
      ],
    },
    {
      heading: "4. Data Anda",
      body: [
        "Data yang Anda masukkan tetap milik Anda. Kami menyimpannya untuk menjalankan layanan dan menampilkannya kembali kepada Anda.",
        "Setiap usaha terpisah satu sama lain. Anda dapat meminta salinan atau penghapusan data melalui kontak di bawah, dan kami akan memprosesnya sesuai kemampuan teknis layanan ini.",
      ],
    },
    {
      heading: "5. Penggunaan yang dilarang",
      body: [
        "Dilarang menggunakan aplikasi untuk mencatat kegiatan yang melanggar hukum, menyalahgunakan akses usaha milik orang lain, atau mencoba membuka data usaha lain, membobol gerbang lisensi, atau mengganggu layanan.",
      ],
    },
    {
      heading: "6. Ketersediaan dan batasan tanggung jawab",
      body: [
        "Kami berupaya menjaga layanan tetap tersedia dan akurat, tetapi layanan disediakan sebagaimana adanya. Kami tidak menjamin bebas gangguan sepenuhnya.",
        "Keputusan usaha berdasarkan laporan aplikasi tetap tanggung jawab Anda. Sejauh diizinkan hukum, kami tidak bertanggung jawab atas kerugian tidak langsung, termasuk kehilangan keuntungan atau kehilangan data akibat penggunaan di luar petunjuk.",
      ],
    },
    {
      heading: "7. Perubahan ketentuan",
      body: [
        "Ketentuan ini dapat diperbarui. Versi terbaru selalu tersedia di halaman ini beserta tanggal pembaruannya. Bila perubahan bersifat penting, kami sampaikan melalui aplikasi atau kanal kontak yang Anda pakai.",
      ],
    },
    {
      heading: "8. Hubungi kami",
      body: [
        "Pertanyaan tentang ketentuan ini, permintaan data, atau keluhan dapat dikirim melalui WhatsApp Accounting Flow di nomor +62 897-9533-344.",
      ],
    },
  ],
  en: [
    {
      heading: "1. Acceptance of terms",
      body: [
        "By creating an account, entering a licence password, or pairing a cashier device, you confirm that you have read and accepted these terms. If you do not agree, please do not use the application.",
      ],
    },
    {
      heading: "2. What Accounting Flow does",
      body: [
        "Accounting Flow is a RECORDING and bookkeeping application for micro, small and medium businesses: sales, purchases, stock, cash, journals, reports and numbered documents.",
        "Accounting Flow does not process payments, does not store card data, does not receive funds and is not a party to any payment transaction between you and your buyers. Every figure stored is a record you entered.",
      ],
    },
    {
      heading: "3. Account, licence and devices",
      body: [
        "A single licence password is shared by the owner of this application. Each account enters it once and the activation is stored on the server.",
        "Cashier or staff devices are paired with a one-time code issued by a licensed account. A paired device works under the permission of the owner who issued the code and loses access when that permission is revoked.",
        "You are responsible for keeping the licence password, your Google account and each device PIN confidential, and for all records made from your account or device.",
      ],
    },
    {
      heading: "4. Your data",
      body: [
        "The data you enter remains yours. We store it in order to run the service and show it back to you.",
        "Each business is isolated from the others. You may request a copy or the deletion of your data through the contact below, and we will process it within the technical limits of this service.",
      ],
    },
    {
      heading: "5. Prohibited use",
      body: [
        "You may not use the application to record unlawful activity, to misuse another business's access, or to attempt to read another business's data, break the licence gate, or disrupt the service.",
      ],
    },
    {
      heading: "6. Availability and limitation of liability",
      body: [
        "We work to keep the service available and accurate, but it is provided as is. We do not guarantee it will be completely uninterrupted.",
        "Business decisions made from the application's reports remain your responsibility. To the extent permitted by law, we are not liable for indirect losses, including lost profit or data lost through use outside these instructions.",
      ],
    },
    {
      heading: "7. Changes to these terms",
      body: [
        "These terms may be updated. The current version is always available on this page together with its update date. If a change is significant we will tell you in the application or through the contact channel you use.",
      ],
    },
    {
      heading: "8. Contact us",
      body: [
        "Questions about these terms, data requests or complaints can be sent over WhatsApp at Accounting Flow +62 897-9533-344.",
      ],
    },
  ],
};

export const LEGAL_PRIVACY: Record<LegalLang, LegalSection[]> = {
  id: [
    {
      heading: "1. Data yang kami proses",
      body: [
        "Identitas akun: nama, alamat surel, dan foto profil yang dikirim Google saat Anda masuk; nomor telepon bila Anda memasukkannya sendiri. Data usaha yang Anda catat: nama usaha, transaksi, stok, pelanggan/pemasok yang Anda daftarkan, dokumen, dan pengaturan aplikasi.",
        "Data teknis: waktu masuk, alamat IP untuk pembatas laju, jenis peramban/perangkat, dan peristiwa keamanan (misalnya percobaan masuk atau pemasangan perangkat yang gagal).",
        "Yang TIDAK kami proses: data kartu atau rekening pembayaran, lokasi GPS berkelanjutan, kontak di ponsel, dan pelacak iklan pihak ketiga.",
      ],
    },
    {
      heading: "2. Dasar dan tujuan pemrosesan",
      body: [
        "Kami memproses data untuk menjalankan layanan yang Anda minta: menampilkan pembukuan Anda, menjaga keamanan akun dan perangkat, mencegah penyalahgunaan, serta memenuhi kewajiban hukum yang berlaku.",
      ],
    },
    {
      heading: "3. Masuk dengan Google",
      body: [
        "Masuk memakai Google OAuth. Google memberi kami identitas dasar (nama, surel, foto profil) — kami tidak melihat dan tidak menyimpan password Google Anda, dan kami tidak membaca isi Gmail, Drive, atau Kalender Anda.",
      ],
    },
    {
      heading: "4. Penyimpanan dan lokasi data",
      body: [
        "Data disimpan pada basis data PostgreSQL terkelola (Neon) dengan pemisahan per usaha dan aturan akses di tingkat basis data sehingga data satu usaha tidak dapat dibaca usaha lain.",
        "Password lisensi tidak pernah disimpan dalam bentuk asli; yang tersimpan hanya nilai hash satu arah. PIN perangkat juga hanya disimpan sebagai hash.",
      ],
    },
    {
      heading: "5. Berbagi data",
      body: [
        "Kami tidak menjual dan tidak menyewakan data Anda. Data hanya dibuka oleh penyedia infrastruktur yang diperlukan untuk menjalankan layanan (hosting dan basis data) atau bila diwajibkan hukum. Data usaha Anda di dalam satu usaha dapat dilihat oleh anggota usaha itu sesuai perannya.",
      ],
    },
    {
      heading: "6. Masa simpan dan penghapusan",
      body: [
        "Data usaha disimpan selama akun/lisensi aktif. Akun yang tidak berlisensi, tidak berkeanggotaan, dan tanpa data sama sekali dapat dihapus otomatis setelah 30 hari.",
        "Anda dapat meminta penghapusan akun atau data melalui kontak di bawah. Penghapusan dilakukan tanpa mengganggu pembukuan usaha lain.",
      ],
    },
    {
      heading: "7. Keamanan",
      body: [
        "Kami memakai sesi terenkripsi, aturan akses per usaha di basis data, pembatas laju, dan pencatatan peristiwa keamanan. Tidak ada sistem yang sempurna; bila Anda menemukan kelemahan, mohon segera memberi tahu kami.",
      ],
    },
    {
      heading: "8. Anak di bawah umur",
      body: ["Layanan ini ditujukan untuk pelaku usaha dan tidak dirancang untuk anak di bawah 18 tahun."],
    },
    {
      heading: "9. Perubahan kebijakan",
      body: ["Kebijakan ini dapat diperbarui; versi terbaru beserta tanggalnya selalu ada di halaman ini."],
    },
    {
      heading: "10. Hubungi kami",
      body: [
        "Pertanyaan privasi, permintaan salinan, atau permintaan penghapusan data dapat dikirim melalui WhatsApp Accounting Flow di nomor +62 897-9533-344.",
      ],
    },
  ],
  en: [
    {
      heading: "1. Data we process",
      body: [
        "Account identity: name, email address and profile photo supplied by Google when you sign in, plus a phone number if you enter one yourself. Business data you record: business name, transactions, stock, customers/suppliers you register, documents and application settings.",
        "Technical data: sign-in times, IP address for rate limiting, browser/device type, and security events (for example failed sign-ins or failed device pairing).",
        "What we do NOT process: card or payment account data, continuous GPS location, phone contacts, and third-party advertising trackers.",
      ],
    },
    {
      heading: "2. Purpose and basis of processing",
      body: [
        "We process data to run the service you asked for: to show your books, to keep your account and devices secure, to prevent misuse, and to meet applicable legal duties.",
      ],
    },
    {
      heading: "3. Signing in with Google",
      body: [
        "Sign-in uses Google OAuth. Google gives us basic identity (name, email, profile photo) — we never see or store your Google password, and we do not read your Gmail, Drive or Calendar contents.",
      ],
    },
    {
      heading: "4. Storage and location of data",
      body: [
        "Data is stored in a managed PostgreSQL database (Neon) with per-business separation and access rules enforced at the database level, so one business's data cannot be read by another.",
        "The licence password is never stored as plain text; only its one-way hash is kept. Device PINs are stored as hashes only.",
      ],
    },
    {
      heading: "5. Sharing data",
      body: [
        "We do not sell or rent your data. Data is only accessed by the infrastructure providers needed to run the service (hosting and database), or where the law requires it. Within one business, its members can see that business's data according to their role.",
      ],
    },
    {
      heading: "6. Retention and deletion",
      body: [
        "Business data is kept while the account/licence is active. Accounts that are unlicensed, not a member of any business and contain no data at all may be deleted automatically after 30 days.",
        "You may request deletion of your account or data through the contact below. Deletion is carried out without disturbing another business's books.",
      ],
    },
    {
      heading: "7. Security",
      body: [
        "We use encrypted sessions, per-business access rules in the database, rate limiting and security event logging. No system is perfect; if you find a weakness, please tell us at once.",
      ],
    },
    {
      heading: "8. Children",
      body: ["This service is intended for business users and is not designed for children under 18."],
    },
    {
      heading: "9. Changes to this policy",
      body: ["This policy may be updated; the current version and its date are always on this page."],
    },
    {
      heading: "10. Contact us",
      body: [
        "Privacy questions, copy requests or deletion requests can be sent over WhatsApp at Accounting Flow +62 897-9533-344.",
      ],
    },
  ],
};
