"use client";
import { tr } from "@/lib/tr";
import { useState } from "react";
import { FAQ, GLOSSARY, GuideContent, TROUBLE } from "@/components/guide";
import { startTour } from "@/components/shell";
import { Button, Card, PageHeader, Tabs } from "@/components/ui";

export default function Help() {
  const [tab, setTab] = useState("guide");
  return (
    <>
      <PageHeader label={tr("Configuration")} title={tr("Pusat Bantuan")} desc={tr("Panduan, FAQ, glosarium, dan pemecahan masalah — hanya untuk fitur yang tersedia.")} actions={<Button onClick={startTour}>{tr("Mulai / ulangi tur terpandu")}</Button>} />
      <Tabs tabs={[{ key: "guide", label: tr("Panduan") }, { key: "faq", label: tr("FAQ") }, { key: "glossary", label: tr("Glosarium") }, { key: "trouble", label: tr("Pemecahan Masalah") }]} value={tab} onChange={setTab} />
      {tab === "guide" && <GuideContent />}
      {tab === "faq" && <div className="grid gap-3">{FAQ.map((f) => <Card key={f.q} title={tr(f.q)}><p className="text-sm text-ink-2">{tr(f.a)}</p></Card>)}</div>}
      {tab === "glossary" && <Card><dl className="grid gap-3">{GLOSSARY.map((g) => <div key={g.t}><dt className="text-sm font-semibold">{tr(g.t)}</dt><dd className="text-sm text-ink-2">{tr(g.d)}</dd></div>)}</dl></Card>}
      {tab === "trouble" && <div className="grid gap-3">{TROUBLE.map((f) => <Card key={f.q} title={tr(f.q)}><p className="text-sm text-ink-2">{tr(f.a)}</p></Card>)}</div>}
    </>
  );
}
