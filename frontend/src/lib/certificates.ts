import type {
  CertificateGalleryLabels,
  CertificateView,
} from "@/components/public/CertificateGallery";
import { formatDateOnly, type LocaleCode } from "./locale";
import { assetUrl, documentHref, type PublicCertificate } from "./public-api";

/**
 * Belge galerisini besleyen sunucu tarafı dönüşümler — üç yüzey (ana sayfa
 * şeridi, /quality, /belgeler) aynı biçimde çizsin diye tek yerde.
 *
 * Adresler burada MUTLAK hâle getirilir (`assetUrl`): backend göreli yol
 * döndürüyor ve istemci bileşeni onu Next kökenine göre çözerdi.
 */
export function toCertificateViews(
  certificates: PublicCertificate[],
  lang: LocaleCode,
): CertificateView[] {
  return certificates.map((c) => ({
    id: c.id,
    name: c.name,
    standard: c.standard,
    certificateNumber: c.certificateNumber,
    issuingBody: c.issuingBody,
    validUntil: formatDateOnly(c.validUntil, lang),
    thumbnailUrl: assetUrl(c.thumbnailUrl),
    fullUrl: assetUrl(c.fullUrl),
    fullWidth: c.fullWidth,
    fullHeight: c.fullHeight,
    documentUrl: c.documentUrl ? documentHref(c.documentUrl) : null,
  }));
}

/** Çeviri anahtarlarının karşılıkları backend'de `TranslationSeedCertificates` içinde. */
export const CERTIFICATE_LABEL_KEYS = [
  "certificates.lightbox.title",
  "certificates.lightbox.close",
  "certificates.lightbox.previous",
  "certificates.lightbox.next",
  "certificates.lightbox.openFull",
  "certificates.lightbox.downloadPdf",
  "quality.certificate.number.label",
  "quality.certificate.issuer.label",
  "quality.certificate.validity.label",
];

export function certificateLabels(
  tr: (key: string, kodIcindekiTurkce: string) => string,
): CertificateGalleryLabels {
  return {
    dialogTitle: tr("certificates.lightbox.title", "Belgeyi büyüt"),
    close: tr("certificates.lightbox.close", "Kapat"),
    previous: tr("certificates.lightbox.previous", "Önceki"),
    next: tr("certificates.lightbox.next", "Sonraki"),
    openFull: tr("certificates.lightbox.openFull", "Tam boyutta aç"),
    downloadPdf: tr("certificates.lightbox.downloadPdf", "PDF indir"),
    number: tr("quality.certificate.number.label", "Belge No"),
    issuer: tr("quality.certificate.issuer.label", "Veren Kurum"),
    validity: tr("quality.certificate.validity.label", "Geçerlilik"),
  };
}
