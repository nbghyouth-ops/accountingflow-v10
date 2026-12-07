import { headers } from "next/headers";
import { LegalDocView } from "@/components/legal-doc-view";
import { LEGAL_PRIVACY, legalLangFrom } from "@/lib/legal-content";

export const metadata = { title: "Kebijakan Privasi — Accounting Flow" };

export default async function LegalPrivacyPage() {
  const lang = legalLangFrom((await headers()).get("accept-language"));
  return (
    <LegalDocView
      lang={lang}
      title={lang === "en" ? "Accounting Flow Privacy Policy" : "Kebijakan Privasi Accounting Flow"}
      intro={
        lang === "en"
          ? "This policy explains what personal and business data Accounting Flow processes, why, and what you can ask us to do with it."
          : "Kebijakan ini menjelaskan data pribadi dan data usaha yang diproses Accounting Flow, alasannya, dan apa yang dapat Anda minta kepada kami."
      }
      sections={LEGAL_PRIVACY[lang]}
    />
  );
}
