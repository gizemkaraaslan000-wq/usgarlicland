"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  buildStructuralLabel,
  netWeightText,
  type PackagingFormat,
  type SizeGrade,
} from "./ProductCard";
import { withLang, type LocaleCode } from "@/lib/locale";
import { translator, type TranslationBundle } from "@/lib/translations";
import type {
  CreateQuoteRequestBody,
  PublicQuoteFormOptions,
  QuoteRequestReceipt,
  RequestFrequency,
  ShipmentWindow,
  VolumeUnit,
} from "@/lib/public-api";

/**
 * Public teklif (RFQ) formu — /quote
 *
 * ⚠ `.admin-surface` sınıfı bu ağaçta ASLA bulunmaz: o sınıf h1–h4'ü Inter'a
 * çevirir, public sitenin başlıkları Fraunces olmalıdır.
 *
 * ── NEDEN BFF VEKİLİ (/api/backend/...) KULLANILMIYOR ────────────────────
 * İki ayrı sebep, ikisi de tek başına belirleyici:
 *
 *  1. Vekil jeton ister. `route.ts` çerezde jeton bulamazsa 401 döner —
 *     ziyaretçide çerez yoktur, form hiç çalışmazdı.
 *
 *  2. Vekilden geçen istekte backend'in gördüğü IP, Next sunucusunun
 *     IP'sidir. Bu İKİ ŞEYİ birden bozar:
 *       • Hız sınırı ("public-form", IP başına saatlik) tüm dünya için TEK
 *         sayaca düşer — bir alıcının gönderimleri diğer herkesi kilitler.
 *       • Kayda damgalanan IpAddress her satırda aynı olur; KVKK rıza
 *         kaydının delil değeri kalmaz.
 *
 * Bu yüzden tarayıcı doğrudan backend'e POST eder. Uç zaten anonimdir
 * ([AllowAnonymous]) ve CORS `Cors:AllowedOrigins` ile açıktır. `apiOrigin`
 * sunucu bileşeninden prop olarak iner — NEXT_PUBLIC_ değişkeni EKLENMEDİ.
 *
 * ── ÇEVİRİ: PAKET PROP OLARAK İNER ───────────────────────────────────────
 * Bu bir istemci bileşenidir ve `getTranslations` ÇAĞIRMAZ; paketi sunucu
 * bileşeni (quote/page.tsx) çeker. Sınırdan `tr` fonksiyonunun kendisi
 * geçemez — fonksiyon prop'u atar (Next 16, server-and-client-boundary) —
 * bu yüzden düz JSON olan paketin kendisi iner ve okuyucu burada,
 * sayfadakiyle AYNI `translator()` ile kurulur.
 */

/* ── Enum sözlükleri ──────────────────────────────────────────────────────
 * Sabit sayıda teknik terim: her satır bir enum değerinin görünen karşılığı.
 * Ürüne dair hiçbir iddia içermez.
 *
 * `label` alanı SİLİNMEDİ: paket alınamadığında (API kapalı) ekrana basılan
 * son çare odur ve anahtarın ne anlama geldiğinin kod içindeki belgesidir.
 * Onaylı çeviri varsa `tr()` onun yerine paket değerini koyar.
 * ---------------------------------------------------------------------- */

const VOLUME_UNITS: { value: VolumeUnit; key: string; label: string }[] = [
  { value: "MetricTon", key: "quote.volumeunit.mt", label: "Ton (MT)" },
  { value: "Kg", key: "quote.volumeunit.kg", label: "Kilogram (kg)" },
  {
    value: "Fcl20Reefer",
    key: "quote.volumeunit.fcl20",
    label: "20' Reefer konteyner (FCL)",
  },
  {
    value: "Fcl40Reefer",
    key: "quote.volumeunit.fcl40",
    label: "40' Reefer konteyner (FCL)",
  },
];

const FREQUENCIES: { value: RequestFrequency; key: string; label: string }[] = [
  { value: "Spot", key: "quote.frequency.spot", label: "Tek seferlik (spot)" },
  { value: "Monthly", key: "quote.frequency.monthly", label: "Aylık" },
  { value: "Quarterly", key: "quote.frequency.quarterly", label: "Üç aylık" },
  { value: "Annual", key: "quote.frequency.annual", label: "Yıllık" },
];

const SHIPMENT_WINDOWS: { value: ShipmentWindow; key: string; label: string }[] = [
  { value: "Immediate", key: "quote.shipment.immediate", label: "Hemen" },
  {
    value: "Within15Days",
    key: "quote.shipment.within15",
    label: "15 gün içinde",
  },
  {
    value: "Within30Days",
    key: "quote.shipment.within30",
    label: "30 gün içinde",
  },
  {
    value: "NextHarvest",
    key: "quote.shipment.nextharvest",
    label: "Gelecek hasat döneminde",
  },
];

/** `translator()` çıktısı: (anahtar, koddaki Türkçe) → gösterilecek metin. */
type Tr = (key: string, kodIcindekiTurkce: string) => string;

/* ── Hata eşlemesi ────────────────────────────────────────────────────────
 * ASP.NET ValidationProblemDetails anahtarları özellik adıdır (PascalCase),
 * form alanlarımız camelCase. Eşleme normalize edilerek yapılır; tanınmayan
 * anahtar KAYBOLMAZ, sayfa başındaki özet listesine düşer.
 * ---------------------------------------------------------------------- */

type FieldErrors = Record<string, string[]>;

function normalizeKey(key: string): string {
  return key.charAt(0).toLowerCase() + key.slice(1);
}

function parseValidationErrors(payload: unknown): {
  fields: FieldErrors;
  general: string[];
} {
  const fields: FieldErrors = {};
  const general: string[] = [];

  if (typeof payload !== "object" || payload === null) return { fields, general };

  const body = payload as {
    errors?: Record<string, string[]>;
    title?: string;
    detail?: string;
  };

  if (body.errors && typeof body.errors === "object") {
    for (const [rawKey, messages] of Object.entries(body.errors)) {
      const list = Array.isArray(messages) ? messages : [String(messages)];
      // "$.volumeAmount" gibi JSON yol anahtarları gövde ayrıştırma hatasından gelir.
      const key = normalizeKey(rawKey.replace(/^\$\.?/, ""));
      if (key === "") general.push(...list);
      else fields[key] = [...(fields[key] ?? []), ...list];
    }
  }

  if (general.length === 0 && Object.keys(fields).length === 0) {
    if (body.detail) general.push(body.detail);
    else if (body.title) general.push(body.title);
  }

  return { fields, general };
}

/* ── Form durumu ──────────────────────────────────────────────────────── */

interface FormState {
  companyLegalName: string;
  contactPerson: string;
  corporateEmail: string;
  phoneCountryCode: string;
  phoneNumber: string;
  countryId: string;
  vatOrRegistrationNo: string;
  website: string;
  productIds: number[];
  volumeAmount: string;
  volumeUnit: VolumeUnit;
  frequency: RequestFrequency;
  shipmentWindow: ShipmentWindow;
  dischargePortText: string;
  incotermId: string;
  specialRequirements: string;
  requestsCatalogue: boolean;
  requestsSamples: boolean;
  consentGiven: boolean;
  /** Tuzak alan (kasa §4.1) — insan görmez, bot doldurur. */
  nickname: string;
}

function initialState(preselectedProductId: number | null): FormState {
  return {
    companyLegalName: "",
    contactPerson: "",
    corporateEmail: "",
    phoneCountryCode: "",
    phoneNumber: "",
    countryId: "",
    vatOrRegistrationNo: "",
    website: "",
    productIds: preselectedProductId === null ? [] : [preselectedProductId],
    volumeAmount: "",
    volumeUnit: "MetricTon",
    frequency: "Spot",
    shipmentWindow: "Immediate",
    dischargePortText: "",
    incotermId: "",
    specialRequirements: "",
    requestsCatalogue: false,
    requestsSamples: false,
    consentGiven: false,
    nickname: "",
  };
}

type Submission =
  | { phase: "editing" }
  | { phase: "sending" }
  | { phase: "sent"; receipt: QuoteRequestReceipt }
  | { phase: "failed"; fields: FieldErrors; general: string[] };

export function QuoteForm({
  options,
  apiOrigin,
  lang,
  preselectedSlug,
  bundle,
}: {
  options: PublicQuoteFormOptions;
  apiOrigin: string;
  lang: LocaleCode;
  preselectedSlug: string | null;
  /** Sunucuda çekilen çeviri paketi; `null` ise metinler koddaki Türkçe kalır. */
  bundle: TranslationBundle | null;
}) {
  const tr = useMemo(() => translator(bundle), [bundle]);

  const preselectedId = useMemo(() => {
    if (!preselectedSlug) return null;
    return options.products.find((p) => p.slug === preselectedSlug)?.id ?? null;
  }, [options.products, preselectedSlug]);

  const [form, setForm] = useState<FormState>(() => initialState(preselectedId));
  const [submission, setSubmission] = useState<Submission>({ phase: "editing" });

  const errors = submission.phase === "failed" ? submission.fields : {};
  const generalErrors = submission.phase === "failed" ? submission.general : [];
  const isSending = submission.phase === "sending";

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleProduct(id: number) {
    setForm((prev) => ({
      ...prev,
      productIds: prev.productIds.includes(id)
        ? prev.productIds.filter((x) => x !== id)
        : [...prev.productIds, id],
    }));
  }

  /** Ülke seçilince telefon kodunu doldurur — kullanıcı kendi yazdıysa DOKUNMAZ. */
  function onCountryChange(value: string) {
    const country = options.countries.find((c) => String(c.id) === value);
    setForm((prev) => ({
      ...prev,
      countryId: value,
      phoneCountryCode:
        prev.phoneCountryCode.trim() === "" && country?.phoneCode
          ? country.phoneCode
          : prev.phoneCountryCode,
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmission({ phase: "sending" });

    // Boş metin alanları null gider: sunucuda "" ile null aynı şey değildir.
    const trimmed = (value: string) => {
      const v = value.trim();
      return v === "" ? null : v;
    };

    const body: CreateQuoteRequestBody = {
      companyLegalName: form.companyLegalName.trim(),
      contactPerson: form.contactPerson.trim(),
      corporateEmail: form.corporateEmail.trim(),
      phoneCountryCode: trimmed(form.phoneCountryCode),
      phoneNumber: trimmed(form.phoneNumber),
      countryId: Number(form.countryId) || 0,
      dischargePortText: trimmed(form.dischargePortText),
      vatOrRegistrationNo: trimmed(form.vatOrRegistrationNo),
      website: trimmed(form.website),
      // Virgüllü giriş ("18,5") Number() ile NaN olur; NaN JSON'da null'a
      // serileşir ve sunucu "alan zorunlu" der — alıcı sebebi anlamaz.
      volumeAmount: Number(form.volumeAmount.replace(",", ".")) || 0,
      volumeUnit: form.volumeUnit,
      frequency: form.frequency,
      incotermId: form.incotermId === "" ? null : Number(form.incotermId),
      shipmentWindow: form.shipmentWindow,
      specialRequirements: trimmed(form.specialRequirements),
      requestsCatalogue: form.requestsCatalogue,
      requestsSamples: form.requestsSamples,
      consentGiven: form.consentGiven,
      productIds: form.productIds,
      // Sayfanın dili — alıcı formu hangi dilde doldurdu. Panelin "Formun
      // Dili" dağılımı buradan beslenir; gönderilmezse satır "bilinmiyor" olur.
      languageCode: lang,
      nickname: form.nickname,
    };

    const fail = (fields: FieldErrors, general: string[]) => {
      setSubmission({ phase: "failed", fields, general });
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    try {
      const response = await fetch(`${apiOrigin}/api/quoterequests`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
      });

      if (response.status === 201) {
        const receipt = (await response.json()) as QuoteRequestReceipt;
        setSubmission({ phase: "sent", receipt });
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      // 429 gövdesiz gelir; doğrulama akışına düşerse alıcı sebebi anlamaz.
      if (response.status === 429) {
        fail({}, [
          tr(
            "quote.error.ratelimit",
            "Bu bağlantıdan kısa sürede çok sayıda talep gönderildi. Lütfen bir süre sonra tekrar deneyin veya doğrudan e-posta ile bize ulaşın.",
          ),
        ]);
        return;
      }

      const payload = await response.json().catch(() => null);
      const parsed = parseValidationErrors(payload);

      if (parsed.general.length === 0 && Object.keys(parsed.fields).length === 0) {
        // {status} yer tutucudur ve çeviride de korunur; ham anahtar değil,
        // gerçek durum kodu basılsın diye çalışma anında değiştirilir.
        parsed.general.push(
          tr(
            "quote.error.http",
            "Talep gönderilemedi (HTTP {status}). Lütfen birazdan tekrar deneyin.",
          ).replace("{status}", String(response.status)),
        );
      }

      fail(parsed.fields, parsed.general);
    } catch {
      fail({}, [
        tr(
          "quote.error.network",
          "Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.",
        ),
      ]);
    }
  }

  if (submission.phase === "sent") {
    return <SuccessPanel receipt={submission.receipt} lang={lang} tr={tr} />;
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-10">
      {(generalErrors.length > 0 || Object.keys(errors).length > 0) && (
        <ErrorSummary general={generalErrors} fields={errors} tr={tr} />
      )}

      {/* ── 01 · Firma Bilgileri ─────────────────────────────────────── */}
      <Section number="01" title={tr("quote.section1.title", "Firma Bilgileri")}>
        <Grid>
          <Field
            label={tr("quote.field.company.label", "Firma ünvanı")}
            required
            name="companyLegalName"
            errors={errors.companyLegalName}
          >
            <input
              id="companyLegalName"
              value={form.companyLegalName}
              onChange={(e) => set("companyLegalName", e.target.value)}
              autoComplete="organization"
              className={inputClass(errors.companyLegalName)}
            />
          </Field>

          <Field
            label={tr("quote.field.contact.label", "İlgili kişi ve görevi")}
            required
            name="contactPerson"
            hint={tr(
              "quote.field.contact.hint",
              "Örnek: Markus Weber, Satın Alma Müdürü",
            )}
            errors={errors.contactPerson}
          >
            <input
              id="contactPerson"
              value={form.contactPerson}
              onChange={(e) => set("contactPerson", e.target.value)}
              autoComplete="name"
              className={inputClass(errors.contactPerson)}
            />
          </Field>

          <Field
            label={tr("quote.field.email.label", "Kurumsal e-posta")}
            required
            name="corporateEmail"
            errors={errors.corporateEmail}
          >
            {/* dir="ltr": e-posta RTL kapta ters okunur. */}
            <input
              id="corporateEmail"
              type="email"
              value={form.corporateEmail}
              onChange={(e) => set("corporateEmail", e.target.value)}
              autoComplete="email"
              dir="ltr"
              className={inputClass(errors.corporateEmail)}
            />
          </Field>

          <Field
            label={tr("quote.field.country.label", "Ülke")}
            required
            name="countryId"
            errors={errors.countryId}
          >
            <select
              id="countryId"
              dir="ltr"
              value={form.countryId}
              onChange={(e) => onCountryChange(e.target.value)}
              className={inputClass(errors.countryId)}
            >
              {/* <option> yalnızca metin taşır: <bdi> buraya konamaz. */}
              <option value="">
                {tr("quote.field.country.placeholder", "Seçiniz")}
              </option>
              {options.countries.map((country) => (
                <option key={country.id} value={country.id}>
                  {lang === "tr" ? country.nameTr : country.nameEn}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label={tr("quote.field.phone.label", "Telefon")}
            name="phoneNumber"
            errors={errors.phoneNumber}
          >
            {/* Alan kodu ve numara AYRI kolonlar; birleşik yazım sunucuda ayrıştırılamaz. */}
            {/*
              GENİŞLİK `basis-*` İLE VERİLİR, `w-*` İLE DEĞİL.

              `inputClass()` içinde `w-full` var. Buraya `w-20` eklemek işe
              YARAMIYORDU: iki sınıf da aynı Tailwind genişlik grubunda ve
              kazananı sınıf özniteliğindeki sıra değil, üretilen CSS'teki sıra
              belirliyor — `w-full` kazanıyordu. Sonuç ölçüldü: ülke kodu kutusu
              327px'e (kapsayıcının tamamı) yayılıyor, numara kutusuna 26px
              kalıyor ve satır ekranı 10px taşırıp yatay kaydırma açıyordu.

              Esnek öğede `flex-basis`, `width`'i EZER (basis auto değilse taban
              boyut odur). Bu yüzden genişlik basis ile, esneme ise grow/shrink
              ile veriliyor; çakışma kalmıyor.

              `min-w-0`: esnek öğenin varsayılan `min-width:auto` değeri
              min-content'e çözülür ve girdi kutusunun kendi taban genişliği
              küçülmeyi bloklar; sıfırlanmazsa numara kutusu yine taşırır.
            */}
            <div className="flex gap-2">
              <input
                id="phoneCountryCode"
                value={form.phoneCountryCode}
                onChange={(e) => set("phoneCountryCode", e.target.value)}
                placeholder="+49"
                dir="ltr"
                aria-label={tr("quote.field.phone.codearia", "Telefon ülke kodu")}
                className={`${inputClass(errors.phoneCountryCode)} basis-20 shrink-0 grow-0`}
              />
              <input
                id="phoneNumber"
                value={form.phoneNumber}
                onChange={(e) => set("phoneNumber", e.target.value)}
                dir="ltr"
                autoComplete="tel-national"
                aria-label={tr("quote.field.phone.numberaria", "Telefon numarası")}
                className={`${inputClass(errors.phoneNumber)} min-w-0 grow`}
              />
            </div>
          </Field>

          <Field
            label={tr("quote.field.vat.label", "Vergi / ticaret sicil numarası")}
            name="vatOrRegistrationNo"
            errors={errors.vatOrRegistrationNo}
          >
            <input
              id="vatOrRegistrationNo"
              value={form.vatOrRegistrationNo}
              onChange={(e) => set("vatOrRegistrationNo", e.target.value)}
              dir="ltr"
              className={inputClass(errors.vatOrRegistrationNo)}
            />
          </Field>

          <Field
            label={tr("quote.field.website.label", "Web sitesi")}
            name="website"
            errors={errors.website}
          >
            <input
              id="website"
              value={form.website}
              onChange={(e) => set("website", e.target.value)}
              placeholder="www.firma.de"
              dir="ltr"
              className={inputClass(errors.website)}
            />
          </Field>
        </Grid>
      </Section>

      {/* ── 02 · Ürün Seçimi ─────────────────────────────────────────── */}
      <Section
        number="02"
        title={tr("quote.section2.title", "Ürün Seçimi")}
        description={tr(
          "quote.section2.description",
          "Birden fazla ürün seçebilirsiniz. En az bir ürün seçilmelidir.",
        )}
      >
        {options.products.length === 0 ? (
          <p className="rounded border border-border-light bg-surface-subtle p-6 text-[14px] leading-6 text-text-muted">
            <BidiText>
              {tr(
                "quote.section2.empty",
                "Katalog şu anda görüntülenemiyor. Talebinizi doğrudan e-posta ile iletebilirsiniz.",
              )}
            </BidiText>
          </p>
        ) : (
          <>
            <fieldset aria-describedby={errors.productIds ? "productIds-error" : undefined}>
              <legend className="sr-only">
                {tr("quote.section2.legend", "Ürünler")}
              </legend>
              <div className="grid gap-3 md:grid-cols-2">
                {options.products.map((product) => {
                  const checked = form.productIds.includes(product.id);
                  /*
                   * Adı yayınlanmamış ürün için yapısal etiket kurulur; ad UYDURULMAZ.
                   *
                   * `tr` İKİNCİ ARGÜMAN OLARAK VERİLMELİDİR. Verilmediğinde
                   * buildStructuralLabel kendi Türkçe yedeğine düşüyordu ve bu
                   * formdaki ürün listesi ÜÇ DİLDE DE Türkçe basılıyordu
                   * ("Saplı Sarımsak — Büyük"), sayfanın geri kalanı çeviriliyken.
                   * Katalog kartı aynı yardımcıyı zaten tr ile çağırıyordu; fark
                   * yalnızca buradaydı.
                   */
                  const title =
                    product.name?.trim() ||
                    buildStructuralLabel(
                      {
                        packagingFormat: product.packagingFormat as PackagingFormat,
                        sizeGrade: product.sizeGrade as SizeGrade,
                      },
                      tr,
                    );
                  const weight = netWeightText(
                    product.netWeightMinG,
                    product.netWeightMaxG,
                  );

                  return (
                    <label
                      key={product.id}
                      className={`flex cursor-pointer items-start gap-3 rounded border p-4 transition-colors duration-[120ms] ease-out ${
                        checked
                          ? "border-sage-deep bg-surface-subtle"
                          : "border-border-light bg-card hover:border-sage-primary"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleProduct(product.id)}
                        className="mt-1 h-4 w-4 shrink-0 accent-sage-deep"
                      />
                      <span className="min-w-0">
                        <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted">
                          {product.sku}
                        </span>
                        <span className="mt-1 block text-[15px] font-medium text-text-main">
                          <BidiText>{title}</BidiText>
                        </span>
                        {weight ? (
                          <span className="mt-1 block text-[13px] text-text-muted">
                            {/* bdi: "400–500 g" RTL'de "g 500–400" olarak TERS okunur. */}
                            <BidiText>
                              {tr("quote.product.netweight", "Net ağırlık:")}
                            </BidiText>{" "}
                            <bdi dir="ltr">{weight}</bdi>
                          </span>
                        ) : null}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {errors.productIds ? (
              <p id="productIds-error" className={errorTextClass}>
                {errors.productIds.join(" ")}
              </p>
            ) : null}
          </>
        )}

        <Grid className="mt-8">
          <Field
            label={tr("quote.field.volume.label", "Talep edilen miktar")}
            required
            name="volumeAmount"
            errors={errors.volumeAmount}
          >
            {/* Genişlik basis ile — gerekçe telefon alanındaki notta. */}
            <div className="flex gap-2">
              <input
                id="volumeAmount"
                inputMode="decimal"
                value={form.volumeAmount}
                onChange={(e) => set("volumeAmount", e.target.value)}
                dir="ltr"
                className={`${inputClass(errors.volumeAmount)} tabular-nums min-w-0 grow`}
              />
              <select
                value={form.volumeUnit}
                onChange={(e) => set("volumeUnit", e.target.value as VolumeUnit)}
                aria-label={tr("quote.field.volume.unitaria", "Miktar birimi")}
                dir="ltr"
                className={`${inputClass(undefined)} basis-[52%] shrink-0 grow-0`}
              >
                {VOLUME_UNITS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {tr(unit.key, unit.label)}
                  </option>
                ))}
              </select>
            </div>
          </Field>

          <Field
            label={tr("quote.field.frequency.label", "Talep sıklığı")}
            name="frequency"
            errors={errors.frequency}
          >
            <select
              id="frequency"
              dir="ltr"
              value={form.frequency}
              onChange={(e) => set("frequency", e.target.value as RequestFrequency)}
              className={inputClass(errors.frequency)}
            >
              {FREQUENCIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {tr(item.key, item.label)}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label={tr("quote.field.shipment.label", "Sevkiyat zamanı")}
            name="shipmentWindow"
            errors={errors.shipmentWindow}
          >
            <select
              id="shipmentWindow"
              dir="ltr"
              value={form.shipmentWindow}
              onChange={(e) => set("shipmentWindow", e.target.value as ShipmentWindow)}
              className={inputClass(errors.shipmentWindow)}
            >
              {SHIPMENT_WINDOWS.map((item) => (
                <option key={item.value} value={item.value}>
                  {tr(item.key, item.label)}
                </option>
              ))}
            </select>
          </Field>
        </Grid>
      </Section>

      {/* ── 03 · Hedef Liman ve Teslim Şekli ────────────────────────── */}
      <Section
        number="03"
        title={tr("quote.section3.title", "Hedef Liman ve Teslim Şekli")}
      >
        <Grid>
          <Field
            label={tr("quote.field.port.label", "Boşaltma limanı")}
            name="dischargePortText"
            hint={tr(
              "quote.field.port.hint",
              "Liman adı ve ülkesi — örnek: Hamburg, Almanya",
            )}
            errors={errors.dischargePortText}
          >
            <input
              id="dischargePortText"
              value={form.dischargePortText}
              onChange={(e) => set("dischargePortText", e.target.value)}
              className={inputClass(errors.dischargePortText)}
            />
          </Field>

          <Field
            label={tr("quote.field.incoterm.label", "Teslim şekli (Incoterm)")}
            name="incotermId"
            errors={errors.incotermId}
          >
            <select
              id="incotermId"
              dir="ltr"
              value={form.incotermId}
              onChange={(e) => set("incotermId", e.target.value)}
              className={inputClass(errors.incotermId)}
            >
              <option value="">
                {tr("quote.field.incoterm.none", "Belirtmek istemiyorum")}
              </option>
              {options.incoterms.map((incoterm) => {
                const description =
                  lang === "tr" ? incoterm.descriptionTr : incoterm.descriptionEn;
                return (
                  <option key={incoterm.id} value={incoterm.id}>
                    {description ? `${incoterm.code} — ${description}` : incoterm.code}
                  </option>
                );
              })}
            </select>
          </Field>
        </Grid>

        <div className="mt-6">
          <Field
            label={tr("quote.field.notes.label", "Özel istekleriniz")}
            name="specialRequirements"
            hint={tr(
              "quote.field.notes.hint",
              "Ambalaj, etiketleme, sertifika veya analiz talepleriniz.",
            )}
            errors={errors.specialRequirements}
          >
            <textarea
              id="specialRequirements"
              rows={5}
              value={form.specialRequirements}
              onChange={(e) => set("specialRequirements", e.target.value)}
              className={`${inputClass(errors.specialRequirements)} h-auto py-3 leading-6`}
            />
          </Field>
        </div>

        <div className="mt-6 space-y-3">
          <CheckboxRow
            id="requestsCatalogue"
            checked={form.requestsCatalogue}
            onChange={(v) => set("requestsCatalogue", v)}
            label={tr(
              "quote.option.catalogue",
              "Ürün kataloğunu e-posta ile almak istiyorum.",
            )}
          />
          <CheckboxRow
            id="requestsSamples"
            checked={form.requestsSamples}
            onChange={(v) => set("requestsSamples", v)}
            label={tr("quote.option.samples", "Numune talep ediyorum.")}
          />
        </div>

        {/*
          TUZAK ALAN (kasa §4.1) — iletişim formuyla aynı kalıp. `display:none`
          DEĞİL: bazı botlar gizli alanı atlar, ekran dışına itilmiş alanı
          doldurur. Kullanıcıya hiçbir şekilde ulaşmaz.
        */}
        <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
          <label htmlFor="quote-nickname">Nickname</label>
          <input
            id="quote-nickname"
            name="nickname"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.nickname}
            onChange={(e) => set("nickname", e.target.value)}
          />
        </div>

        {/* KVKK — sunucu bu kutu işaretlenmeden kaydı HİÇ açmaz. */}
        <div
          className={`mt-8 rounded border p-5 ${
            errors.consentGiven
              ? "border-status-danger-fg bg-status-danger-bg"
              : "border-border-light bg-surface-subtle"
          }`}
        >
          <CheckboxRow
            id="consentGiven"
            checked={form.consentGiven}
            onChange={(v) => set("consentGiven", v)}
            label={tr(
              "quote.consent.label",
              "Teklif talebimin değerlendirilmesi amacıyla paylaştığım kişisel verilerin işlenmesine açık rıza veriyorum.",
            )}
            required
          />
          {errors.consentGiven ? (
            <p className={`${errorTextClass} ms-7`}>{errors.consentGiven.join(" ")}</p>
          ) : null}
        </div>
      </Section>

      <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-border-light pt-8">
        <button
          type="submit"
          disabled={isSending}
          className="inline-flex h-input-public items-center rounded bg-sage-deep px-8 text-[15px] font-semibold text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-60"
        >
          <BidiText>
            {isSending
              ? tr("quote.submit.sending", "Gönderiliyor…")
              : tr("quote.submit.label", "Teklif Talebini Gönder")}
          </BidiText>
        </button>

        <p className="text-[13px] leading-5 text-text-muted">
          <BidiText>
            {tr(
              "quote.submit.note",
              "Talebiniz ulaştığında ekranda bir referans numarası göreceksiniz.",
            )}
          </BidiText>
        </p>
      </div>
    </form>
  );
}

/* ── Başarı ekranı ────────────────────────────────────────────────────── */

function SuccessPanel({
  receipt,
  lang,
  tr,
}: {
  receipt: QuoteRequestReceipt;
  lang: LocaleCode;
  tr: Tr;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mt-10 rounded-lg border border-border-light bg-card p-8 md:p-12"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
        <BidiText>{tr("quote.success.eyebrow", "Teklif Talebi")}</BidiText>
      </p>

      {/* Fraunces — globals.css h1–h4 kuralı, sınıfla ezilmiyor. */}
      <h2 className="mt-4 text-[30px] leading-[1.15] font-semibold text-text-main md:text-[38px]">
        <BidiText>{tr("quote.success.heading", "Talebiniz alındı.")}</BidiText>
      </h2>

      <p className="mt-5 max-w-[62ch] text-[15px] leading-7 text-text-muted">
        <BidiText>
          {tr(
            "quote.success.body",
            "Talebiniz kayıt altına alındı ve ihracat ekibimize iletildi. Aşağıdaki referans numarasını saklayın; bizimle iletişime geçtiğinizde talebinizi bu numarayla buluruz.",
          )}
        </BidiText>
      </p>

      <dl className="mt-8 grid gap-px overflow-hidden rounded border border-border-light bg-border-light sm:grid-cols-3">
        <ReceiptCell label={tr("quote.success.reference", "Referans numarası")}>
          {/* Mono + bdi: referans Latin harf/rakam karışımı, RTL'de bölünmemeli. */}
          <bdi dir="ltr" className="font-mono text-[17px] font-semibold tracking-[0.04em]">
            {receipt.referenceNo}
          </bdi>
        </ReceiptCell>
        <ReceiptCell label={tr("quote.success.receivedat", "Alınma zamanı")}>
          <bdi dir="ltr" className="tabular-nums">
            {formatReceivedAt(receipt.receivedAt, lang)}
          </bdi>
        </ReceiptCell>
        <ReceiptCell label={tr("quote.success.productcount", "Talep edilen ürün")}>
          <bdi dir="ltr" className="tabular-nums">
            {receipt.productCount}
          </bdi>
        </ReceiptCell>
      </dl>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href={withLang("/products", lang)}
          className="inline-flex h-input-public items-center rounded bg-sage-deep px-6 text-[14px] font-semibold text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary"
        >
          <BidiText>
            {tr("quote.success.cta.products", "Ürünleri incelemeye devam edin")}
          </BidiText>
        </Link>
        <Link
          href={withLang("/", lang)}
          className="inline-flex h-input-public items-center rounded border border-border-light px-6 text-[14px] font-medium text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
        >
          <BidiText>{tr("quote.success.cta.home", "Ana sayfaya dönün")}</BidiText>
        </Link>
      </div>
    </div>
  );
}

/**
 * Sunucudan UTC gelir. Sunucu saatini olduğu gibi basmak alıcının saatiyle
 * saatlerce oynar; yerel saate çevrilir. Ayrıştırılamayan değer OLDUĞU GİBİ
 * gösterilir — tarih uydurulmaz.
 */
function formatReceivedAt(iso: string, lang: LocaleCode): string {
  // .NET Z'siz döndürebilir ("2026-09-04T20:22:18"); bu değer UTC'dir.
  const normalized = /[Zz]|[+-]\d{2}:\d{2}$/.test(iso) ? iso : `${iso}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return iso;

  // Rakamlar dört dilde de Batı Arapça (0-9) kalır — "ar" yerine "ar-u-nu-latn".
  const tag = lang === "ar" ? "ar-u-nu-latn" : lang === "tr" ? "tr-TR" : lang;
  return new Intl.DateTimeFormat(tag, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function ReceiptCell({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-card p-5">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">
        <BidiText>{label}</BidiText>
      </dt>
      <dd className="mt-2 text-text-main">{children}</dd>
    </div>
  );
}

/* ── Hata özeti ───────────────────────────────────────────────────────── */

function ErrorSummary({
  general,
  fields,
  tr,
}: {
  general: string[];
  fields: FieldErrors;
  tr: Tr;
}) {
  const items = [
    ...general.map((message) => ({
      key: `general-${message}`,
      message,
      target: null as string | null,
    })),
    ...Object.entries(fields).flatMap(([field, messages]) =>
      messages.map((message) => ({ key: `${field}-${message}`, message, target: field })),
    ),
  ];

  return (
    <div
      role="alert"
      className="mb-10 rounded border border-status-danger-fg bg-status-danger-bg p-5"
    >
      <p className="text-[14px] font-semibold text-status-danger-fg">
        {/* {count} yer tutucudur ve çeviride de korunur; madde sayısı burada girer. */}
        <BidiText>
          {tr(
            "quote.error.summary",
            "Talep gönderilemedi. Lütfen aşağıdaki {count} maddeyi düzeltin.",
          ).replace("{count}", String(items.length))}
        </BidiText>
      </p>
      <ul className="mt-3 list-disc space-y-1 ps-5 text-[13px] leading-6 text-status-danger-fg">
        {items.map((item) => (
          <li key={item.key}>
            {item.target ? (
              <a href={`#${item.target}`} className="underline underline-offset-2">
                <BidiText>{item.message}</BidiText>
              </a>
            ) : (
              <BidiText>{item.message}</BidiText>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Yerleşim yardımcıları ────────────────────────────────────────────── */

/**
 * Arayüz metnini bidi algoritmasından İZOLE eder.
 *
 * NEDEN GEREKLİ: sayfa Arapça istendiğinde kabuk RTL olur, ama form
 * etiketleri hâlâ TÜRKÇE'dir (çevrilene kadar; bkz. sayfadaki fallback
 * uyarısı). Türkçe bir cümle RTL kapta çözümlenince cümle sonundaki nokta
 * satırın BAŞINA kaçar ("Firma ünvanı zorunludur." → ".Firma ünvanı zorunludur")
 * ve parantezli terimler ters okunur.
 *
 * <bdi> = izolasyon + dir="auto". dir SABİTLENMİYOR: metin bir gün Arapçaya
 * çevrildiğinde aynı sarmalayıcı onu kendiliğinden RTL çözer. Blok hizası
 * kabuktan gelmeye devam eder, yani RTL yerleşim (sağdan başlayan sütun
 * sırası) BOZULMAZ — yalnızca metnin iç sırası doğrulanır.
 *
 * Aynı gerekçe SpecTable ve ProductCard'da da uygulandı.
 */
function BidiText({ children }: { children: React.ReactNode }) {
  return <bdi>{children}</bdi>;
}

const errorTextClass = "mt-2 text-[13px] leading-5 text-status-danger-fg";

function inputClass(errors: string[] | undefined): string {
  const base =
    "h-input-public w-full rounded border bg-card px-3 text-[15px] text-text-main outline-none transition-colors duration-[120ms] ease-out focus:border-sage-deep focus:ring-1 focus:ring-sage-deep";
  return errors ? `${base} border-status-danger-fg` : `${base} border-border-light`;
}

function Section({
  number,
  title,
  description,
  children,
}: {
  number: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-12 border-t border-border-light pt-10 first:mt-0 first:border-t-0 first:pt-0">
      <div className="flex items-baseline gap-4">
        <span className="font-mono text-[13px] font-semibold text-sage-deep">
          {number}
        </span>
        {/* Fraunces */}
        <h2 className="text-[24px] leading-8 font-semibold text-text-main">
          <BidiText>{title}</BidiText>
        </h2>
      </div>

      {description ? (
        <p className="mt-3 max-w-[62ch] text-[14px] leading-6 text-text-muted">
          <BidiText>{description}</BidiText>
        </p>
      ) : null}

      <div className="mt-6">{children}</div>
    </section>
  );
}

function Grid({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`grid gap-6 md:grid-cols-2 ${className}`}>{children}</div>;
}

function Field({
  label,
  name,
  hint,
  required,
  errors,
  children,
}: {
  label: string;
  name: string;
  hint?: string;
  required?: boolean;
  errors?: string[];
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={name} className="block text-[13px] font-medium text-text-main">
        <BidiText>{label}</BidiText>
        {required ? (
          <span className="ms-1 text-status-danger-fg" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      {hint ? (
        <p className="mt-1 text-[12px] leading-5 text-text-muted">
          <BidiText>{hint}</BidiText>
        </p>
      ) : null}

      <div className="mt-2">{children}</div>

      {errors ? (
        <p className={errorTextClass}>
          <BidiText>{errors.join(" ")}</BidiText>
        </p>
      ) : null}
    </div>
  );
}

function CheckboxRow({
  id,
  checked,
  onChange,
  label,
  required,
}: {
  id: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  required?: boolean;
}) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-sage-deep"
      />
      <span className="text-[14px] leading-6 text-text-main">
        <BidiText>{label}</BidiText>
        {required ? (
          <span className="ms-1 text-status-danger-fg" aria-hidden="true">
            *
          </span>
        ) : null}
      </span>
    </label>
  );
}
