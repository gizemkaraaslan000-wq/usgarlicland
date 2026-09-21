"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { readProblem } from "../rfq/readProblem";
import type { LanguageDto, LanguageState } from "@/lib/api-types";

/**
 * İçerik dilleri — kasa Diller §6: sıralamak, aktifliği değiştirmek, adı düzeltmek.
 *
 * ── BİLİNÇLİ OLARAK YOK ─────────────────────────────────────────────────
 *  • Dil ekleme: desteklenen diller kapalı küme; arayüz kabuğunun sözlüğü
 *    kodda dört dil için var. Yeni dil geliştirici işidir.
 *  • Silme: kasa §3 "genelde engelle" — pasife almak yeter, içerik kalır.
 *  • Varsayılanı değiştirme: varsayılan dil çevirilerin KAYNAK dilidir;
 *    değiştirmek bir düğme değil, içerik göçüdür.
 * Arka uçta da bu uçlar yok (LanguagesController).
 */

const numberFormat = new Intl.NumberFormat("tr-TR");

const inputClass =
  "h-8 w-full rounded border border-border-light bg-card px-2 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2";
const smallButton =
  "h-7 rounded border border-border-light px-2 text-[11px] text-text-main hover:bg-surface-subtle disabled:opacity-40";

export function LanguagesEditor({
  languages,
  counts,
  canWrite,
}: {
  languages: LanguageDto[];
  counts: LanguageState[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState({ nativeName: "", englishName: "" });
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const disabled = busy || isRefreshing || !canWrite;

  async function call(url: string, init: RequestInit, okText: string): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(url, init);
      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return false;
      }
      setMessage({ tone: "ok", text: okText });
      startRefresh(() => router.refresh());
      return true;
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "İşlem başarısız." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  function save(language: LanguageDto, patch: Partial<Pick<LanguageDto, "nativeName" | "englishName" | "isActive">>, okText: string) {
    return call(`/api/backend/api/languages/${language.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nativeName: patch.nativeName ?? language.nativeName,
        englishName: patch.englishName ?? language.englishName,
        isActive: patch.isActive ?? language.isActive,
      }),
    }, okText);
  }

  const move = (language: LanguageDto, direction: "up" | "down") =>
    call(`/api/backend/api/languages/${language.id}/move?direction=${direction}`,
      { method: "POST" }, "Sıra güncellendi.");

  if (languages.length === 0) {
    return <p className="text-[13px] text-text-muted">Dil kaydı bulunamadı.</p>;
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-[13px]">
          <thead>
            <tr className="border-b border-border-light text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
              <th className="pb-2 pe-4 font-semibold">Dil</th>
              <th className="pb-2 pe-4 font-semibold">Durum</th>
              <th className="pb-2 pe-4 text-right font-semibold">Girilmiş</th>
              <th className="pb-2 pe-4 text-right font-semibold">Yayında</th>
              {canWrite && <th className="pb-2 text-right font-semibold">İşlem</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-row-rule">
            {languages.map((language, index) => {
              const count = counts.find((c) => c.code === language.code);
              const isEditing = editing === language.id;

              return (
                <tr key={language.id}>
                  <td className="py-2.5 pe-4 align-middle">
                    <span className="font-mono text-[12px] font-semibold text-text-main">
                      {language.code.toUpperCase()}
                    </span>
                    {isEditing ? (
                      <span className="mt-2 grid grid-cols-2 gap-2">
                        <input aria-label="Kendi dilindeki adı" className={inputClass} maxLength={60}
                          value={draft.nativeName}
                          onChange={(e) => setDraft({ ...draft, nativeName: e.target.value })} />
                        <input aria-label="İngilizce adı" className={inputClass} maxLength={60}
                          value={draft.englishName}
                          onChange={(e) => setDraft({ ...draft, englishName: e.target.value })} />
                      </span>
                    ) : (
                      <>
                        <span className="ms-2 text-text-main">{language.nativeName}</span>
                        <span className="ms-1.5 text-[12px] text-text-muted">· {language.englishName}</span>
                      </>
                    )}
                    {language.isRtl && (
                      <span className="ms-2 rounded-badge bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold text-text-muted">
                        RTL
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pe-4 text-text-muted">
                    {language.isDefault ? (
                      <span title="Eksik çeviriler bu dile düşer; pasife alınamaz.">Kaynak dil · sitede</span>
                    ) : language.isActive ? (
                      <span className="text-status-success-fg">Sitede</span>
                    ) : (
                      <span className="text-status-warning-fg">Pasif · sitede yok</span>
                    )}
                  </td>
                  <td className="py-2.5 pe-4 text-right tabular-nums text-text-muted">
                    {numberFormat.format(count?.valueCount ?? 0)}
                  </td>
                  {/*
                    "Yayında" yalnızca Approved satırları sayar — public paketin
                    gerçekten döndürdüğü şey. Fark, onay bekleyen iştir.
                  */}
                  <td className="py-2.5 pe-4 text-right tabular-nums font-medium text-text-main">
                    {numberFormat.format(count?.approvedCount ?? 0)}
                  </td>
                  {canWrite && (
                    <td className="py-2.5 text-right">
                      <span className="inline-flex flex-wrap justify-end gap-1">
                        {isEditing ? (
                          <>
                            <button type="button" className={smallButton}
                              disabled={disabled || !draft.nativeName.trim() || !draft.englishName.trim()}
                              onClick={async () => {
                                if (await save(language, {
                                  nativeName: draft.nativeName, englishName: draft.englishName,
                                }, "Ad kaydedildi.")) setEditing(null);
                              }}>
                              Kaydet
                            </button>
                            <button type="button" className={smallButton} disabled={disabled}
                              onClick={() => setEditing(null)}>
                              Vazgeç
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" className={smallButton} disabled={disabled || index === 0}
                              aria-label={`${language.nativeName} yukarı`} onClick={() => move(language, "up")}>↑</button>
                            <button type="button" className={smallButton}
                              disabled={disabled || index === languages.length - 1}
                              aria-label={`${language.nativeName} aşağı`} onClick={() => move(language, "down")}>↓</button>
                            <button type="button" className={smallButton} disabled={disabled}
                              onClick={() => {
                                setDraft({ nativeName: language.nativeName, englishName: language.englishName });
                                setEditing(language.id);
                              }}>
                              Adı düzenle
                            </button>
                            {!language.isDefault && (
                              <button type="button" className={smallButton} disabled={disabled}
                                onClick={() => save(language, { isActive: !language.isActive },
                                  language.isActive
                                    ? "Pasife alındı — en geç 1 dakikada dil seçiciden ve site haritasından düşer. İçerik silinmedi."
                                    : "Açıldı — en geç 1 dakikada dil seçicide görünür.")}>
                                {language.isActive ? "Pasife al" : "Aç"}
                              </button>
                            )}
                          </>
                        )}
                      </span>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-[12px] text-text-muted">
        Pasife alınan dil sitede görünmez; içeriği silinmez. Yeni dil eklemek ve
        kaynak dili değiştirmek geliştirici işidir (arayüz sözlüğü ve çeviri
        kaynağı kodda).
      </p>

      <p role={message?.tone === "error" ? "alert" : "status"}
        className={`mt-2 text-[12px] ${message?.tone === "error" ? "text-status-danger-fg" : "text-status-success-fg"}`}>
        {message?.text ?? " "}
      </p>
    </div>
  );
}
