import type {
  QuoteRequestSource,
  QuoteRequestStatus,
  RequestFrequency,
  ShipmentWindow,
  VolumeUnit,
} from "@/lib/api-types";

/**
 * RFQ ekranının ortak sözlükleri ve biçimleyicileri.
 *
 * NEDEN TEK DOSYA: aynı hacim, aynı tarih ve aynı para birimi hem detay
 * sayfasında (sunucu bileşeni) hem durum güncelleme kartında (istemci bileşeni)
 * yazılıyor. İki yerde ayrı yazılırsa binlik ayracı bir ekranda nokta, öbüründe
 * virgül olur. Burada `"use client"` YOKTUR — dosya her iki tarafta da içe
 * aktarılabilsin diye saftır.
 *
 * Sayı ve tarih biçimi tr-TR: binlik nokta, ondalık virgül, tarih gg.aa.yyyy.
 */

/* ── Etiket sözlükleri ────────────────────────────────────────────────── */

/** Kısa birim — hacmin yanında, tablo hücresinde. */
export const VOLUME_UNIT_LABEL: Record<VolumeUnit, string> = {
  Kg: "kg",
  MetricTon: "ton",
  Fcl20Reefer: "× 20 ft",
  Fcl40Reefer: "× 40 ft",
};

/** Uzun birim — detay alanında, yer darlığı olmayan yerde. */
const VOLUME_UNIT_LONG: Record<VolumeUnit, string> = {
  Kg: "kilogram",
  MetricTon: "metrik ton",
  Fcl20Reefer: "× 20 ft reefer konteyner (FCL)",
  Fcl40Reefer: "× 40 ft reefer konteyner (FCL)",
};

export const FREQUENCY_LABEL: Record<RequestFrequency, string> = {
  Spot: "Tek seferlik (spot)",
  Monthly: "Aylık",
  Quarterly: "Üç aylık",
  Annual: "Yıllık",
};

export const SHIPMENT_WINDOW_LABEL: Record<ShipmentWindow, string> = {
  Immediate: "Hemen",
  Within15Days: "15 gün içinde",
  Within30Days: "30 gün içinde",
  NextHarvest: "Gelecek hasatta",
};

export const SOURCE_LABEL: Record<QuoteRequestSource, string> = {
  WebForm: "Web formu",
  Manual: "Elle girildi",
  Email: "E-posta",
};

/**
 * Durumların YAŞAM DÖNGÜSÜ sırası.
 *
 * ⚠ Bu sıra yalnızca seçicinin okunabilirliği içindir; sunucuda geçiş kısıtı
 * YOKTUR ve istemci de kısıtlamaz. Operatör hangi durumu seçerse o uygulanır —
 * gerçek hayatta talep "İnceleniyor"dan doğrudan "İlgisiz"e düşebilir.
 */
export const STATUS_LIFECYCLE: QuoteRequestStatus[] = [
  "New",
  "UnderReview",
  "OnHold",
  "SampleSent",
  "Quoted",
];

/** Kapanış durumları — backend bunlarda ClosedAt damgalar. */
export const STATUS_CLOSING: QuoteRequestStatus[] = ["Won", "Lost", "Irrelevant"];

export function isClosingStatus(status: QuoteRequestStatus): boolean {
  return STATUS_CLOSING.includes(status);
}

/* ── Sayı ve para ─────────────────────────────────────────────────────── */

const numberFormat = new Intl.NumberFormat("tr-TR", {
  maximumFractionDigits: 2,
});

const eurFormat = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

/** Tahmini değer. null ise sayı UYDURULMAZ — çağıran taraf "—" gösterir. */
export function formatEur(value: number | null): string | null {
  return value === null ? null : eurFormat.format(value);
}

/** "24 ton" · "2 × 40 ft" — birim yoksa yalnızca sayı. */
export function formatVolume(
  amount: number | null,
  unit: VolumeUnit | null,
): string | null {
  if (amount === null) return null;
  const number = formatNumber(amount);
  return unit === null ? number : `${number} ${VOLUME_UNIT_LABEL[unit]}`;
}

export function volumeUnitLong(unit: VolumeUnit): string {
  return VOLUME_UNIT_LONG[unit] ?? unit;
}

/* ── Tarih ────────────────────────────────────────────────────────────── */

const dateFormat = new Intl.DateTimeFormat("tr-TR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const dateTimeFormat = new Intl.DateTimeFormat("tr-TR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** gg.aa.yyyy — geçersiz veya boş tarihte null döner, "—" çağıranın işi. */
export function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : dateFormat.format(date);
}

/** gg.aa.yyyy SS:dd — zaman damgasının delil değeri olduğu yerlerde (KVKK). */
export function formatDateTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : dateTimeFormat.format(date);
}

/* ── Müşterinin girdiği bağlantılar ───────────────────────────────────── */

/**
 * Web sitesi alanı PUBLIC FORMDAN gelir; içeriği saldırganın denetimindedir.
 * `javascript:` ve `data:` şemaları tıklandığında sayfanın kendi kaynağında
 * kod çalıştırır. Bu yüzden yalnızca http/https bağlantıya çevrilir; geri
 * kalan her şey düz metin olarak gösterilir — gizlenmez, ama tıklanmaz.
 */
export function safeExternalHref(value: string | null): string | null {
  if (!value) return null;

  const trimmed = value.trim();
  if (trimmed === "") return null;

  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

/** Telefon: ülke kodu ve numara ayrı kolonlarda tutulur, ekranda birleşir. */
export function formatPhone(
  countryCode: string | null,
  number: string | null,
): string | null {
  const parts = [countryCode?.trim(), number?.trim()].filter(
    (part): part is string => Boolean(part),
  );
  return parts.length === 0 ? null : parts.join(" ");
}
