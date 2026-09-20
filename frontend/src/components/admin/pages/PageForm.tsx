"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type {
  LanguageDto,
  PageDetail,
  PageReference,
  PageStatus,
  UpsertPageBody,
} from "@/lib/api-types";
import { MediaPicker } from "../library/MediaPicker";
import { readProblem } from "../rfq/readProblem";

/**
 * Serbest sayfa formu — kasa: HTML-Sayfalar §6.
 *
 * ── GÖVDE NEDEN DÜZ HTML KUTUSU ──────────────────────────────────────────
 * Kasa §12 ortamdan "zengin metin editörü" bekliyor; projede yok ve bu
 * modülle birlikte eklenmedi. Gerekçe açık yazılsın: WYSIWYG editör (TipTap,
 * Lexical) yüz kilobaytlık bir bağımlılıktır ve ilk yasal sayfalar için
 * gerekmiyor. Eksiklik §12 raporunda; eklenirse bu kutunun yerine geçer,
 * veri modeli DEĞİŞMEZ (ikisi de temizlenmiş HTML üretir).
 *
 * ── KAYDEDİNCE GERİ OKUNAN METİN TEMİZLENMİŞTİR ──────────────────────────
 * Sunucu gövdeyi temizleyip saklıyor; kaydetmeden sonra form yeniden
 * yükleniyor. Yani yazarın gördüğü şey ZİYARETÇİNİN göreceği şeyle aynı —
 * attığı bir etiketi sessizce kaybetmiş olmaz, kutuda kaybolduğunu görür.
 *
 * ── ÖNİZLEME PANELDE DEĞİL, AYRI ADRESTE ─────────────────────────────────
 * Ham HTML'i panelin kendi DOM'una basmak, panelde XSS açardı. Önizleme
 * KAYDEDİLMİŞ (yani temizlenmiş) gövdeyi ayrı bir adreste gösterir.
 */

const ALLOWED_TAGS =
  "p, br, hr, h2, h3, h4, strong, em, u, s, ul, ol, li, blockquote, a, table, thead, tbody, tr, th, td, sup, sub";

export function PageForm({
  page,
  languages,
  references,
}: {
  /** `null` ise yeni sayfa. */
  page: PageDetail | null;
  /**
   * Aktif diller. Yeni sayfada metin satırları buradan kurulur — var olan
   * sayfada `page.texts` zaten aktif dillerin TAMAMINI taşıyor.
   */
  languages: LanguageDto[];
  /** Var olan sayfaya işaret eden yerler; doluysa silme kapalıdır. */
  references: PageReference[];
}) {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();

  const [form, setForm] = useState(() => buildForm(page, languages));
  const [activeLanguage, setActiveLanguage] = useState(form.texts[0]?.languageId ?? 0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const anyBusy = busy || isNavigating;
  const active = form.texts.find((t) => t.languageId === activeLanguage) ?? form.texts[0];

  // Kasa §4.5: boş sayfa yayınlanamaz. Sunucu da reddediyor; buradaki kontrol
  // hatayı kaydetmeden ÖNCE göstermek için.
  const hasCompleteLanguage = form.texts.some(
    (t) => t.title.trim().length > 0 && t.body.trim().length > 0,
  );
  const blocked = form.status === "Published" && !hasCompleteLanguage;

  async function save() {
    setBusy(true);
    setMessage(null);

    const body: UpsertPageBody = {
      internalName: form.internalName.trim(),
      slug: form.slug.trim() || null,
      status: form.status,
      excludeFromSearch: form.excludeFromSearch,
      sortOrder: Number.parseInt(form.sortOrder, 10) || 0,
      heroMediaAssetId: form.heroMediaAssetId,
      texts: form.texts.map((t) => ({
        languageId: t.languageId,
        title: t.title.trim() || null,
        body: t.body.trim() || null,
        metaDescription: t.metaDescription.trim() || null,
      })),
    };

    try {
      const response = await fetch(
        page ? `/api/backend/api/pages/${page.id}` : "/api/backend/api/pages",
        {
          method: page ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }

      if (!page) {
        const created = (await response.json()) as { id: number };
        startNavigation(() => router.push(`/admin/pages/${created.id}`));
        return;
      }

      setMessage({ tone: "ok", text: "Kaydedildi" });
      startNavigation(() => router.refresh());
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? `Kaydedilemedi: ${e.message}` : "Kaydedilemedi.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!page) return;

    // Geri alınamaz bir işlem; onay şart.
    if (!window.confirm(`"${page.internalName}" sayfası silinecek. Emin misiniz?`)) return;

    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/backend/api/pages/${page.id}`, { method: "DELETE" });

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }

      startNavigation(() => router.push("/admin/pages"));
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? `Silinemedi: ${e.message}` : "Silinemedi.",
      });
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle";
  const labelClass =
    "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

  return (
    <div className="space-y-6">
      {/* ── Kimlik ── */}
      <section className="rounded border border-border-light bg-card p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="page-name" className={labelClass}>
              Panel adı
            </label>
            <input
              id="page-name"
              type="text"
              maxLength={150}
              value={form.internalName}
              disabled={anyBusy}
              placeholder="Gizlilik Politikası"
              onChange={(e) => {
                setForm({ ...form, internalName: e.target.value });
                setMessage(null);
              }}
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-text-muted">
              Yalnızca panelde görünür; ziyaretçi bunu görmez. Sayfanın başlığı aşağıda,
              dil başına girilir.
            </p>
          </div>

          <div>
            <label htmlFor="page-slug" className={labelClass}>
              Adres
            </label>
            <span className="flex items-center gap-1">
              <span className="text-[13px] text-text-muted">/</span>
              <input
                id="page-slug"
                type="text"
                maxLength={120}
                value={form.slug}
                disabled={anyBusy}
                placeholder="gizlilik"
                onChange={(e) => {
                  setForm({ ...form, slug: e.target.value });
                  setMessage(null);
                }}
                className={`${inputClass} font-mono`}
              />
            </span>
            <p className="mt-1 text-[11px] leading-5 text-text-muted">
              Boş bırakılırsa panel adından türetilir. Sitenin kendi adresleri
              (<span className="font-mono">products</span>,{" "}
              <span className="font-mono">contact</span>, …) kullanılamaz; kaydetmede
              reddedilir.
            </p>
          </div>
        </div>

        {page && page.previousSlugs.length > 0 && (
          <p className="mt-4 rounded border border-border-light bg-surface-subtle px-3 py-2 text-[11px] leading-5 text-text-muted">
            <span className="font-medium text-text-main">Eski adresler</span> — bu
            sayfaya kalıcı olarak (301) yönleniyor:{" "}
            {page.previousSlugs.map((s) => (
              <span key={s} className="me-2 font-mono">
                /{s}
              </span>
            ))}
            <br />
            Adres değiştirdiğinizde eskisi otomatik olarak buraya eklenir; e-postalarda
            ve sözleşmelerde geçen bağlantılar kırılmaz.
          </p>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="page-status" className={labelClass}>
              Durum
            </label>
            <select
              id="page-status"
              value={form.status}
              disabled={anyBusy}
              onChange={(e) => {
                setForm({ ...form, status: e.target.value as PageStatus });
                setMessage(null);
              }}
              className={inputClass}
            >
              <option value="Draft">Taslak</option>
              <option value="Published">Yayında</option>
              <option value="Archived">Arşiv</option>
            </select>
          </div>

          <div>
            <label htmlFor="page-sort" className={labelClass}>
              Sıra
            </label>
            <input
              id="page-sort"
              type="number"
              value={form.sortOrder}
              disabled={anyBusy}
              onChange={(e) => {
                setForm({ ...form, sortOrder: e.target.value });
                setMessage(null);
              }}
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>

          <div className="md:col-span-3">
            {/*
              Şerit arka planı — kasa: Sayfa-Basliklari §2 "arkaPlanGorsel",
              §9 "Gorsel-Yukleme kuralları geçerli".

              Bu form dosya YÜKLEMEZ; kitaplıktaki bir kayda bağlanır. İmza
              doğrulaması, tekilleştirme ve boyut sınırı Medya ekranında
              çalışıyor; ikinci bir yükleme hattı o korumaları baştan yazmak
              olurdu. Sunucu ayrıca türün görsel olduğunu doğruluyor.
            */}
            <MediaPicker
              kind="Image"
              label="Başlık şeridi arka planı"
              value={form.heroMediaAssetId}
              disabled={anyBusy}
              onChange={(id) => {
                setForm({ ...form, heroMediaAssetId: id });
                setMessage(null);
              }}
            />
            <p className="mt-1 text-[11px] leading-5 text-text-muted">
              İsteğe bağlı. Seçilirse sayfa başlığının arkasında görünür.
              Görsel DEKORATİFTİR — ekran okuyucuya okunmaz, bu yüzden metnin
              taşıdığı bir bilgiyi görselin içine koymayın.
            </p>
          </div>

          <div className="flex items-end">
            <label
              htmlFor="page-noindex"
              className="flex items-start gap-2.5 pb-2 text-[13px] text-text-main"
            >
              <input
                id="page-noindex"
                type="checkbox"
                checked={form.excludeFromSearch}
                disabled={anyBusy}
                onChange={(e) => {
                  setForm({ ...form, excludeFromSearch: e.target.checked });
                  setMessage(null);
                }}
                className="mt-0.5 size-4 accent-sage-deep"
              />
              <span>
                Arama motoru dışında
                <span className="mt-0.5 block text-[11px] text-text-muted">
                  Teşekkür/ara sayfalar için. Site haritasına da girmez. Yasal sayfalar
                  için işaretlemeyin.
                </span>
              </span>
            </label>
          </div>
        </div>
      </section>

      {/* ── Dil başına metin ── */}
      <section className="rounded border border-border-light bg-card">
        <div className="flex flex-wrap gap-1 border-b border-border-light px-3 pt-3">
          {form.texts.map((text) => {
            const complete = text.title.trim().length > 0 && text.body.trim().length > 0;
            const isActive = text.languageId === activeLanguage;

            return (
              <button
                key={text.languageId}
                type="button"
                onClick={() => setActiveLanguage(text.languageId)}
                className={`flex items-center gap-2 rounded-t border-b-2 px-3 py-2 text-[13px] ${
                  isActive
                    ? "border-sage-deep font-semibold text-text-main"
                    : "border-transparent text-text-muted hover:text-text-main"
                }`}
              >
                <span className="font-mono text-[12px]">{text.languageCode.toUpperCase()}</span>
                {/* Renk TEK BAŞINA bilgi taşımaz: nokta + başlık metni. */}
                <span
                  aria-hidden
                  title={complete ? "Dolu" : "Eksik"}
                  className={`size-1.5 rounded-full ${
                    complete ? "bg-status-success-fg" : "bg-border-light"
                  }`}
                />
                <span className="sr-only">{complete ? "dolu" : "eksik"}</span>
              </button>
            );
          })}
        </div>

        {active && (
          <div className="space-y-4 p-5">
            <div>
              <label htmlFor="page-title" className={labelClass}>
                Başlık ({active.languageName})
              </label>
              <input
                id="page-title"
                type="text"
                maxLength={200}
                value={active.title}
                disabled={anyBusy}
                onChange={(e) => {
                  setForm(patchText(form, active.languageId, { title: e.target.value }));
                  setMessage(null);
                }}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="page-body" className={labelClass}>
                İçerik ({active.languageName})
              </label>
              <textarea
                id="page-body"
                rows={18}
                maxLength={60000}
                value={active.body}
                disabled={anyBusy}
                spellCheck={false}
                placeholder="<h2>Başlık</h2>&#10;<p>Metin…</p>"
                onChange={(e) => {
                  setForm(patchText(form, active.languageId, { body: e.target.value }));
                  setMessage(null);
                }}
                className="w-full resize-y rounded border border-border-light bg-card px-3 py-2 font-mono text-[12px] leading-6 text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle"
              />
              <p className="mt-1 text-[11px] leading-5 text-text-muted">
                HTML. Sunucuda <span className="font-medium text-text-main">temizlenir</span>:
                yalnızca <span className="font-mono">{ALLOWED_TAGS}</span> geçer.{" "}
                <span className="font-mono">script</span>, <span className="font-mono">style</span>,{" "}
                <span className="font-mono">iframe</span> ve{" "}
                <span className="font-mono">style</span>/<span className="font-mono">class</span>{" "}
                öznitelikleri atılır. Kaydettikten sonra bu kutuda temizlenmiş hâli görürsünüz —
                kaybolan bir etiket varsa hemen belli olur.
              </p>
            </div>

            <div>
              <label htmlFor="page-meta" className={labelClass}>
                Arama sonucu açıklaması ({active.languageName})
              </label>
              <textarea
                id="page-meta"
                rows={2}
                maxLength={300}
                value={active.metaDescription}
                disabled={anyBusy}
                onChange={(e) => {
                  setForm(patchText(form, active.languageId, { metaDescription: e.target.value }));
                  setMessage(null);
                }}
                className="w-full resize-y rounded border border-border-light bg-card px-3 py-2 text-[13px] leading-6 text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle"
              />
            </div>
          </div>
        )}
      </section>

      {/* ── Eylemler ── */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded border border-border-light bg-card px-5 py-3">
        <p
          role={message?.tone === "error" ? "alert" : "status"}
          className={`flex items-center gap-2 text-[12px] ${
            message?.tone === "error"
              ? "text-status-danger-fg"
              : message
                ? "text-status-success-fg"
                : blocked
                  ? "text-status-warning-fg"
                  : "text-text-muted"
          }`}
        >
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />
          {message?.text ??
            (blocked
              ? "Yayına almak için en az bir dilde başlık ve içerik gerekiyor"
              : isNavigating
                ? "Yenileniyor…"
                : " ")}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {page && (
            <Link
              href={`/admin/pages/${page.id}/preview`}
              target="_blank"
              rel="noreferrer"
              className="h-9 rounded border border-border-light px-3 text-[13px] leading-[34px] font-medium text-text-main hover:bg-surface-subtle"
            >
              Önizle
            </Link>
          )}

          {page && (
            <button
              type="button"
              onClick={remove}
              disabled={anyBusy || references.length > 0}
              title={
                references.length > 0
                  ? "Bu sayfaya bağlantı var; önce bağlantılar kaldırılmalı."
                  : undefined
              }
              className="h-9 rounded border border-status-danger-fg/40 px-3 text-[13px] font-medium text-status-danger-fg transition-colors duration-[120ms] hover:bg-status-danger-bg disabled:cursor-not-allowed disabled:opacity-50"
            >
              Sil
            </button>
          )}

          <button
            type="button"
            onClick={save}
            disabled={anyBusy || blocked || form.internalName.trim().length === 0}
            className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Kaydediliyor…" : page ? "Kaydet" : "Oluştur"}
          </button>
        </div>
      </section>

      {/* Kasa §3: silmeden önce "bu sayfaya şu yerlerden bağlantı var" uyarısı. */}
      {references.length > 0 && (
        <p className="rounded border border-status-warning-fg/30 bg-status-warning-bg px-4 py-2.5 text-[12px] leading-5 text-status-warning-fg">
          <span className="font-semibold">Bu sayfaya bağlantı var, silinemez:</span>{" "}
          {references.map((r) => `${r.surface} — ${r.description}`).join(" · ")}
        </p>
      )}
    </div>
  );
}

/* ── Form durumu ───────────────────────────────────────────────────────── */

interface TextRow {
  languageId: number;
  languageCode: string;
  languageName: string;
  title: string;
  body: string;
  metaDescription: string;
}

interface FormState {
  internalName: string;
  slug: string;
  status: PageStatus;
  excludeFromSearch: boolean;
  sortOrder: string;
  heroMediaAssetId: number | null;
  texts: TextRow[];
}

function buildForm(page: PageDetail | null, languages: LanguageDto[]): FormState {
  // Yeni sayfada satırlar aktif dillerden kurulur; var olan sayfada uç zaten
  // aktif dillerin tamamını boş metinle birlikte döndürüyor.
  const texts: TextRow[] =
    page?.texts.map((t) => ({
      languageId: t.languageId,
      languageCode: t.languageCode,
      languageName: t.languageName,
      title: t.title,
      body: t.body,
      metaDescription: t.metaDescription ?? "",
    })) ??
    languages.map((l) => ({
      languageId: l.id,
      languageCode: l.code,
      languageName: l.nativeName,
      title: "",
      body: "",
      metaDescription: "",
    }));

  return {
    internalName: page?.internalName ?? "",
    slug: page?.slug ?? "",
    status: page?.status ?? "Draft",
    excludeFromSearch: page?.excludeFromSearch ?? false,
    sortOrder: String(page?.sortOrder ?? 0),
    heroMediaAssetId: page?.heroMediaAssetId ?? null,
    texts,
  };
}

function patchText(form: FormState, languageId: number, patch: Partial<TextRow>): FormState {
  return {
    ...form,
    texts: form.texts.map((t) => (t.languageId === languageId ? { ...t, ...patch } : t)),
  };
}
