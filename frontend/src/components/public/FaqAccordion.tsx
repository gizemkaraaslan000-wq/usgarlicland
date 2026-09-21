import type { PublicFaqItem } from "@/lib/public-api";
import { FaqHashOpener } from "./FaqHashOpener";

/**
 * SSS akordeonu.
 *
 * ── NEDEN YERLİ <details> ────────────────────────────────────────────────
 * Kasa §13 (Next.js): "Akordeon için yerel `details` öğesi yeterli, kütüphane
 * gerekmez — §4.6'yı da bedava çözer." §4.6 şunu istiyor: kapalı cevap
 * tarayıcı içi aramada (Ctrl+F) bulunabilmeli. Tarayıcılar `details` içindeki
 * gizli metni arayıp bulduğunda öğeyi kendiliğinden açar; `display:none` ile
 * kurulmuş bir akordeon bunu yapamaz.
 *
 * Sunucu bileşenidir: hiç JavaScript göndermez, JavaScript kapalıyken çalışır.
 *
 * ── ÇAPA (§4.5) ──────────────────────────────────────────────────────────
 * Her sorunun kendi kimliği var: `#soru-<slug>`. Destek ekibi tek bir soruya
 * bağlantı verebilir. Çapayla gelinen soruyu FaqHashOpener açar: CSS
 * `open` özniteliğini değiştiremez (önceki `target:[&]:open` sınıfı hiçbir
 * şey yapmıyordu — soruya kayıyor ama kapalı bırakıyordu).
 *
 * ── İLK SORU AÇIK (§4.4) ─────────────────────────────────────────────────
 * Sayfa boş görünmesin diye ilki `open` gelir. Kasa "birden fazla açılabilsin"
 * diyor: `name` özniteliği KULLANILMADI, o öznitelik aynı anda tek öğe açık
 * kalmasını zorlar ve alıcı iki cevabı karşılaştıramaz.
 */
export function FaqAccordion({ items }: { items: PublicFaqItem[] }) {
  return (
    <div className="divide-y divide-border-light border-y border-border-light">
      <FaqHashOpener />
      {items.map((item, index) => (
        <details
          key={item.slug}
          id={`soru-${item.slug}`}
          open={index === 0}
          className="group scroll-mt-24"
        >
          <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-5 text-[16px] font-medium text-text-main transition-colors duration-[120ms] hover:text-sage-deep md:text-[17px]">
            <bdi>{item.question}</bdi>

            {/* İşaret yalnızca görseldir; durumu <details> kendisi duyurur. */}
            <span
              aria-hidden="true"
              className="mt-1 shrink-0 text-sage-deep transition-transform duration-200 group-open:rotate-45"
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
          </summary>

          {/*
            whitespace-pre-line: cevap DÜZ METİN olarak saklanıyor ve paragraflar
            satır sonuyla ayrılıyor. React metni kaçışlar, yani panele HTML
            yazılsa bile ekranda etiket olarak değil metin olarak görünür.
          */}
          <div className="pb-6 pe-10">
            <p className="max-w-[68ch] whitespace-pre-line text-[15px] leading-7 text-text-muted">
              <bdi>{item.answer}</bdi>
            </p>
          </div>
        </details>
      ))}
    </div>
  );
}

/**
 * SSS yapılandırılmış verisi (schema.org FAQPage).
 *
 * Kasa §9: "Bu modülün en büyük değeri SEO'dur" ve §15 "Düzelt" listesinde
 * üretilmemesi kayıp olarak geçiyor. Arama motoru soruları doğrudan sonuçta
 * gösterebilir.
 *
 * ⚠ ŞART: işaretlenen içerik sayfadaki içerikle BİREBİR aynı olmalı, gizli
 * soru işaretlenmemeli. Bu yüzden bileşen akordeonla AYNI diziyi alır; uç
 * zaten yalnızca yayında ve çevirisi çözülmüş kayıtları döndürüyor.
 */
export function FaqStructuredData({ items }: { items: PublicFaqItem[] }) {
  if (items.length === 0) return null;

  const payload = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <script
      type="application/ld+json"
      // JSON.stringify çıktısı JSON'dur, HTML değil; "</script>" dizisi
      // içerikte geçerse etiketi erken kapatmasın diye kaçışlanıyor.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(payload).replace(/</g, "\\u003c"),
      }}
    />
  );
}
