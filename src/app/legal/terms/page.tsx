import { headers } from "next/headers";
import { LegalDocView } from "@/components/legal-doc-view";
import { LEGAL_TERMS, legalLangFrom } from "@/lib/legal-content";

export const metadata = { title: "Syarat Layanan — Accounting Flow" };

export default async function LegalTermsPage() {
  const lang = legalLangFrom((await headers()).get("accept-language"));
  return (
    <LegalDocView
      lang={lang}
      title={lang === "en" ? "Accounting Flow Terms of Service" : "Syarat Layanan Accounting Flow"}
      intro={
        lang === "en"
          ? "These terms govern your use of the Accounting Flow recording and bookkeeping application."
          : "Ketentuan ini mengatur penggunaan Anda atas aplikasi pencatatan dan pembukuan Accounting Flow."
      }
      sections={LEGAL_TERMS[lang]}
    />
  );
}
