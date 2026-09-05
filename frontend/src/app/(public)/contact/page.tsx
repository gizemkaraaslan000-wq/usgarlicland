import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { chrome, resolveLocale, withLang, type LocaleCode } from "@/lib/locale";
import { getPublicCompany, type PublicCompany } from "@/lib/public-api";

/**
 * İletişim — /contact
 *
 * Sunucu bileşeni. Dil bu sayfanın kendi `searchParams`'ından okunur; `dir`/`lang`
 * PublicShell'de verilir (gerekçe: `(public)/layout.tsx` başındaki not).
 *
 * ⚠ DÜRÜSTLÜK SINIRI — İKİ AYRI KARAR:
 *
 *  1. ADRES, TELEFON, E-POSTA VE INSTAGRAM SABİT YAZILMAZ. Hepsi
 *     `/api/public/company` ucundan gelir; alan boşsa o satır GİZLENİR.
 *     Alıcı bu numarayı arayacak: uydurma bir numara, boş bir satırdan çok daha
 *     pahalıya mal olur. Aynı kural altbilgide de uygulanıyor (SiteFooter).
 *
 *  2. İLETİŞİM FORMU YALNIZCA ARAYÜZDÜR VE BUNU SÖYLER. Veritabanında
 *     `ContactMessage` tablosu var, ancak onu yazacak bir API ucu HENÜZ YOK —
 *     yani gönderilecek bir adres yok. Bu durumda üç seçenek vardı:
 *       (a) Formu hiç göstermemek → sayfanın tasarımı eksik kalır.
 *       (b) Çalışıyormuş gibi gösterip "Mesajınız gönderildi" demek → YALAN.
 *       (c) Formu göstermek, alanları devre dışı bırakmak ve NEDENİNİ yazmak.
 *     (c) seçildi. Gönder butonu `aria-disabled` + `title` ile pasiftir ve hiçbir
 *     `<form>` elemanı yoktur; dolayısıyla tıklama da Enter da bir şey
 *     göndermez. Alanlar `fieldset disabled` ile kapalıdır: kullanıcı hiçbir yere
 *     ulaşmayacak uzun bir mesaj yazıp kaybetmesin. Alternatifler (e-posta ve
 *     teklif formu) formun hemen altında yazılıdır.
 *
 * ⚠ `.admin-surface` sınıfı bu ağaçta ASLA kullanılmaz: o sınıf h1–h4'ü Inter'a
 * çevirir, public sitenin başlıkları Fraunces olmalıdır.
 */

export const metadata: Metadata = {
  title: "İletişim · US Garlic Land",
  description:
    "US Garlic Land iletişim bilgileri ve teklif talebi için doğrudan bağlantı.",
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const lang = resolveLocale(params.lang).code;
  const t = chrome(lang);

  const company = await getPublicCompany();

  return (
    <PublicShell lang={lang}>
      {lang !== "tr" && (
        <p className="border-b border-border-light bg-surface-subtle px-6 py-2 text-center text-[12px] text-text-muted">
          <bdi>{t.fallbackNotice}</bdi>
        </p>
      )}

      <PageIntro />
      <DetailsSection lang={lang} company={company} />
      <FormSection lang={lang} company={company} />
      <ClosingCta lang={lang} />
    </PublicShell>
  );
}

/* ═══════════════════════════ Giriş ═══════════════════════════ */

function PageIntro() {
  return (
    <section className="bg-canvas px-6 pt-16 pb-12 md:pt-20 md:pb-16">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
          <bdi>US GARLIC LAND · İletişim</bdi>
        </p>

        <h1 className="mt-5 max-w-[18ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
          <bdi>Bize doğrudan ulaşın.</bdi>
        </h1>

        <span aria-hidden="true" className="mt-8 block h-px w-16 bg-gold-accent" />

        <p className="mt-6 max-w-[62ch] text-[16px] leading-8 text-text-muted md:text-[18px]">
          <bdi>
            Ürün, numune ve sevkiyat sorularınız için aşağıdaki kanallardan
            bize ulaşabilirsiniz. Miktar ve hedef liman içeren talepler için
            teklif formu daha hızlı sonuç verir: talebiniz referans numarasıyla
            kayda geçer.
          </bdi>
        </p>
      </div>
    </section>
  );
}

/* ═══════════════════ 1 · İletişim bilgileri (API) ═══════════════════ */

function DetailsSection({
  lang,
  company,
}: {
  lang: LocaleCode;
  company: PublicCompany | null;
}) {
  const t = chrome(lang);

  const addressParts = [company?.addressLine, company?.district, company?.city].filter(
    (part): part is string => Boolean(part && part.trim()),
  );

  const phones = [company?.phone1, company?.phone2].filter(
    (phone): phone is string => Boolean(phone && phone.trim()),
  );

  const email = company?.email?.trim() || null;
  const instagramHandle = company?.instagramHandle?.replace(/^@/, "").trim() || null;

  const hasAnything =
    addressParts.length > 0 || phones.length > 0 || Boolean(email) || Boolean(instagramHandle);

  return (
    <section className="bg-card px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>Bilgiler</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[22ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>{company?.displayName ?? t.brandLine}</bdi>
        </h2>

        {hasAnything ? (
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {addressParts.length > 0 && (
              <DetailCard label="Adres">
                <address className="text-[15px] leading-7 not-italic text-text-main">
                  {addressParts.map((part) => (
                    <span key={part} className="block">
                      <bdi>{part}</bdi>
                    </span>
                  ))}
                </address>
              </DetailCard>
            )}

            {phones.length > 0 && (
              <DetailCard label={t.footer.phone}>
                <ul className="space-y-2 text-[15px] leading-7">
                  {phones.map((phone) => (
                    <li key={phone}>
                      {/*
                        Sınıf B — telefon numarası rakamla BAŞLAR; RTL kapta koşu
                        ters çözülür ve numara yanlış okunur. Yön SABİTLENİR.
                      */}
                      <a
                        href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                        className="font-mono text-text-main underline-offset-4 hover:underline"
                      >
                        <bdi dir="ltr">{phone}</bdi>
                      </a>
                    </li>
                  ))}
                </ul>
              </DetailCard>
            )}

            {email && (
              <DetailCard label={t.footer.email}>
                <a
                  href={`mailto:${email}`}
                  className="text-[15px] leading-7 text-text-main underline-offset-4 hover:underline"
                >
                  <bdi dir="ltr">{email}</bdi>
                </a>
              </DetailCard>
            )}

            {instagramHandle && (
              <DetailCard label={t.footer.instagram}>
                <a
                  href={`https://www.instagram.com/${instagramHandle}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-[15px] leading-7 text-text-main underline-offset-4 hover:underline"
                >
                  <bdi dir="ltr">@{instagramHandle}</bdi>
                </a>
              </DetailCard>
            )}
          </div>
        ) : (
          /*
            Firma kaydı okunamadı. Örnek adres/telefon KONMAZ; alıcıya durum
            söylenir ve çalışan tek kanal (teklif formu) gösterilir.
          */
          <div className="mt-12 rounded border border-dashed border-border-light bg-surface-subtle p-8">
            <p className="max-w-[62ch] text-[15px] leading-7 text-text-muted">
              <bdi>{t.footer.contactUnavailable}</bdi>
            </p>
            <Link
              href={withLang("/quote", lang)}
              className="mt-6 inline-flex h-input-public items-center rounded border border-border-light bg-card px-6 text-[14px] font-medium text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
            >
              <bdi>Teklif formuna gidin</bdi>
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

function DetailCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded border border-border-light bg-card p-6">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
        <bdi>{label}</bdi>
      </h3>
      <span aria-hidden="true" className="mt-3 block h-px w-10 bg-gold-accent" />
      <div className="mt-4">{children}</div>
    </div>
  );
}

/* ═══════════════════ 2 · Mesaj formu (yalnızca arayüz) ═══════════════════ */

function FormSection({
  lang,
  company,
}: {
  lang: LocaleCode;
  company: PublicCompany | null;
}) {
  const email = company?.email?.trim() || null;
  const hasPhone = Boolean(company?.phone1?.trim() || company?.phone2?.trim());

  return (
    <section className="bg-canvas px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[900px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>Mesaj</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[24ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>Mesaj formu henüz açık değil.</bdi>
        </h2>

        {/*
          Uyarı formun ÜSTÜNDE duruyor: kullanıcı alanları görmeden önce durumu
          bilsin. Ayrıntılı gerekçe ve alternatifler formun altında.
        */}
        <p className="mt-6 max-w-[62ch] rounded border border-status-warning-fg/30 bg-status-warning-bg p-4 text-[14px] leading-6 text-status-warning-fg">
          <bdi>
            Aşağıdaki alanlar formun tasarımını gösterir; şu anda devre dışıdır
            ve mesaj göndermez. Nedeni ve bu arada işleyen kanallar formun
            hemen altında yazıyor.
          </bdi>
        </p>

        {/*
          ⚠ Burada bilinçli olarak <form> ELEMANI YOK: form olsaydı Enter tuşu
          sayfayı kendine geri gönderir ve kullanıcı bir şey gönderdiğini
          sanabilirdi. Alanlar `fieldset disabled` ile kapalı, buton `type="button"`.
        */}
        <div className="mt-8 rounded-lg border border-border-light bg-card p-6 md:p-8">
          <fieldset disabled className="space-y-6">
            <legend className="sr-only">İletişim formu — devre dışı önizleme</legend>

            <div className="grid gap-6 md:grid-cols-2">
              <Field id="contact-name" label="Ad Soyad" autoComplete="name" />
              <Field id="contact-company" label="Firma" autoComplete="organization" />
              <Field
                id="contact-email"
                label="E-posta"
                type="email"
                autoComplete="email"
              />
              <Field id="contact-subject" label="Konu" />
            </div>

            <div>
              <FieldLabel htmlFor="contact-message">Mesajınız</FieldLabel>
              <textarea
                id="contact-message"
                rows={6}
                className="mt-2 w-full rounded border border-border-light bg-card px-3 py-2 text-[15px] leading-6 text-text-main disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-text-faint"
              />
            </div>
          </fieldset>

          <button
            type="button"
            aria-disabled="true"
            aria-describedby="contact-form-status"
            title="Mesaj gönderimi henüz etkin değil."
            className="mt-8 inline-flex h-input-public cursor-not-allowed items-center rounded border border-border-light bg-surface-subtle px-6 text-[14px] font-semibold text-text-muted"
          >
            <bdi>Gönder</bdi>
          </button>
        </div>

        {/* ── Neden çalışmıyor, bu arada ne yapılabilir ── */}
        <div
          id="contact-form-status"
          className="mt-8 rounded border border-border-light bg-card p-6 md:p-8"
        >
          <h3 className="text-[17px] font-semibold text-text-main">
            <bdi>Neden gönderemiyorsunuz?</bdi>
          </h3>
          <span aria-hidden="true" className="mt-3 block h-px w-10 bg-gold-accent" />

          <p className="mt-4 max-w-[62ch] text-[14px] leading-6 text-text-muted">
            <bdi>
              Mesajları karşılayacak sunucu ucu henüz yayına alınmadı. Formu
              çalışıyormuş gibi gösterip mesajınızı hiçbir yere ulaşmadan
              kaybetmektense, alanları kapatıp durumu söylemeyi tercih ettik.
              Yayına alındığında bu bölüm kaldırılacak.
            </bdi>
          </p>

          <p className="mt-6 text-[12px] font-semibold uppercase tracking-[0.12em] text-text-muted">
            <bdi>Bu arada</bdi>
          </p>

          <ul className="mt-3 max-w-[62ch] space-y-3 text-[14px] leading-6 text-text-muted">
            {/* E-posta satırı yalnızca adres API'den geldiyse çıkar — adres UYDURULMAZ. */}
            {email && (
              <li>
                <bdi>Doğrudan e-posta yazabilirsiniz:</bdi>{" "}
                <a
                  href={`mailto:${email}`}
                  className="font-medium text-text-main underline-offset-4 hover:underline"
                >
                  <bdi dir="ltr">{email}</bdi>
                </a>
              </li>
            )}
            <li>
              <bdi>
                Miktar, teslim şekli ve hedef liman içeren talepler için teklif
                formu çalışıyor; talebiniz referans numarasıyla kayda geçer.
              </bdi>
            </li>
            {/* Numara kaydı yoksa bu satır da yok — olmayan bir kanal önerilmez. */}
            {hasPhone && (
              <li>
                <bdi>
                  Telefon numaralarımız bu sayfanın üst bölümünde ve altbilgide
                  yazılı.
                </bdi>
              </li>
            )}
          </ul>

          <Link
            href={withLang("/quote", lang)}
            className="mt-6 inline-flex h-input-public items-center rounded bg-sage-deep px-6 text-[14px] font-semibold text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary"
          >
            <bdi>Teklif Formunu Açın</bdi>
          </Link>
        </div>
      </div>
    </section>
  );
}

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="block text-[13px] font-medium text-text-main">
      <bdi>{children}</bdi>
    </label>
  );
}

function Field({
  id,
  label,
  type = "text",
  autoComplete,
}: {
  id: string;
  label: string;
  type?: string;
  autoComplete?: string;
}) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        className="mt-2 h-input-public w-full rounded border border-border-light bg-card px-3 text-[15px] text-text-main disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-text-faint"
      />
    </div>
  );
}

/* ═══════════════════════════ Kapanış ═══════════════════════════ */

function ClosingCta({ lang }: { lang: LocaleCode }) {
  return (
    <section className="bg-canvas px-6 pb-20 md:pb-24">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-col gap-6 rounded-lg border border-gold-accent bg-card p-8 md:flex-row md:items-end md:justify-between md:p-12">
          <div>
            <h2 className="max-w-[24ch] text-[24px] leading-tight font-semibold text-text-main md:text-[30px]">
              <bdi>Önce ürünü mü görmek istersiniz?</bdi>
            </h2>
            <p className="mt-3 max-w-[56ch] text-[15px] leading-7 text-text-muted">
              <bdi>
                Ambalaj formatları ve boy sınıfları katalogda; üretim yöntemimiz
                ve yayınlanabilir belgeler Kalite ve İhracat sayfasında.
              </bdi>
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={withLang("/products", lang)}
              className="rounded bg-sage-deep px-6 py-3 text-[14px] font-semibold text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary"
            >
              <bdi>Ürünleri İnceleyin</bdi>
            </Link>
            <Link
              href={withLang("/quality", lang)}
              className="rounded border border-border-light px-6 py-3 text-[14px] font-semibold text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
            >
              <bdi>Kalite ve İhracat</bdi>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
