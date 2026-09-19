"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Breadcrumb, type Crumb } from "./Breadcrumb";

/**
 * Üst çubuk: solda kırıntı yolu + sayfa başlığı, ortada arama, sağda kullanıcı.
 *
 * Bildirim çanında KIRMIZI NOKTA YOKTUR (DESIGN_SYSTEM.md §10). Panel günde bir
 * özet gönderir, talep başına anlık bildirim değil — sürekli yanan bir nokta
 * operatörü kısa sürede körleştirir.
 *
 * ── ARAMA NASIL ÇALIŞIR ──────────────────────────────────────────────────
 * Kutu daha önce `disabled` idi: "arayacak ikinci bir ekran yok" diye. Artık
 * dört liste ekranının dördünde de backend araması var, dolayısıyla kutu
 * BULUNDUĞU EKRANDA arar ve terimi o ekranın kendi filtresine yazar:
 *
 *   /admin/quote-requests → ?q=      (firma adı · referans no · e-posta)
 *   /admin/products       → ?q=      (SKU · slug)
 *   /admin/media          → ?q=      (dosya adı · etiket)
 *   /admin/translations   → ?search= (anahtar adı · iki dildeki metin)
 *
 * BİRLEŞİK (global) ARAMA DEĞİLDİR ve öyleymiş gibi durmaz: her ekranda ne
 * aradığı placeholder'da yazılı. Tek kutuda dört varlığı birden aramak için
 * backend'de böyle bir uç yok; olmayan bir şeyi varmış gibi göstermektense
 * kutu bulunduğu ekranın aramasını yapıyor.
 *
 * Arama yapılamayan ekranlarda (panel girişi, detay sayfaları, ayarlar) kutu
 * teklif taleplerine gider — panelin en sık aranan listesi odur.
 */

interface TopbarProps {
  title: string;
  crumbs: Crumb[];
  userInitials: string;
}

interface SearchTarget {
  /** Formun gideceği rota. */
  path: string;
  /** O rotanın arama parametresinin adı. */
  param: string;
  placeholder: string;
  /** Kutunun altındaki ekran okuyucu etiketi. */
  label: string;
}

const RFQ_TARGET: SearchTarget = {
  path: "/admin/quote-requests",
  param: "q",
  placeholder: "Firma, referans no veya e-posta ara",
  label: "Teklif taleplerinde ara",
};

/** Yol öneki → arama hedefi. Sıra önemli değil; eşleşme öneke göre yapılır. */
const TARGETS: SearchTarget[] = [
  RFQ_TARGET,
  {
    path: "/admin/messages",
    param: "q",
    placeholder: "Ad, e-posta veya mesaj metni ara",
    label: "Mesajlarda ara",
  },
  {
    path: "/admin/products",
    param: "q",
    placeholder: "SKU veya ürün kodu ara",
    label: "Ürünlerde ara",
  },
  {
    path: "/admin/media",
    param: "q",
    placeholder: "Dosya adı veya etiket ara",
    label: "Medya kitaplığında ara",
  },
  {
    path: "/admin/translations",
    param: "search",
    placeholder: "Anahtar adı veya metin ara",
    label: "Çevirilerde ara",
  },
];

/**
 * Bulunulan ekranın arama hedefi.
 *
 * Detay sayfaları (/admin/products/4) LİSTE ekranı sayılmaz: orada arama
 * yapmak listeye dönmek demektir ve terim listeye taşınır — bu doğru davranış,
 * bu yüzden önek eşleşmesi yeterli.
 */
function resolveTarget(pathname: string): SearchTarget {
  return (
    TARGETS.find(
      (target) =>
        pathname === target.path || pathname.startsWith(`${target.path}/`),
    ) ?? RFQ_TARGET
  );
}

export function Topbar({ title, crumbs, userInitials }: TopbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [isSigningOut, setIsSigningOut] = useState(false);

  const target = resolveTarget(pathname);

  /*
   * Kutunun içeriği ADRESTEN gelir, kendi state'inden değil — ama yazarken
   * kontrollü olmalı. İkisini birden karşılamak için: state, URL değiştiğinde
   * render sırasında düzeltilir (React'in önerdiği yöntem; effect değil).
   */
  const urlTerm = searchParams.get(target.param) ?? "";
  const [draft, setDraft] = useState(urlTerm);
  const [syncedTerm, setSyncedTerm] = useState(urlTerm);

  if (urlTerm !== syncedTerm) {
    setSyncedTerm(urlTerm);
    setDraft(urlTerm);
  }

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();

    const term = draft.trim();
    const params = new URLSearchParams();

    /*
     * Aynı ekranda arıyorsak diğer filtreler KORUNUR: "Almanya · Yeni" görünümü
     * içinde arama yapan operatör ülkeyi ve durumu kaybetmemeli. Başka ekrana
     * gidiyorsak taşınmaz — oradaki parametre adları farklıdır.
     */
    const stayingHere =
      pathname === target.path || pathname.startsWith(`${target.path}/`);

    if (stayingHere) {
      for (const [key, value] of searchParams.entries()) {
        // Sayfa numarası taşınmaz: yeni terimle 7. sayfa çoğunlukla boştur.
        if (key !== target.param && key !== "page") params.set(key, value);
      }
    }

    if (term) params.set(target.param, term);

    setSyncedTerm(term);

    const query = params.toString();
    router.push(query ? `${target.path}?${query}` : target.path);
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 flex h-topbar items-center gap-4 border-b border-border-light bg-card px-6">
      <div className="min-w-0 flex-1">
        <Breadcrumb crumbs={crumbs} />
        <h1 className="truncate text-[20px] font-semibold leading-tight tracking-[-0.01em] text-text-main">
          {title}
        </h1>
      </div>

      <form
        role="search"
        onSubmit={submitSearch}
        className="hidden lg:block"
        /*
         * method/action da veriliyor: JavaScript yüklenmeden önce Enter'a
         * basılırsa tarayıcı formu kendi gönderir ve doğru ekrana düşer.
         * onSubmit çalıştığında preventDefault bunu devralır.
         */
        method="get"
        action={target.path}
      >
        <input
          type="search"
          name={target.param}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={target.placeholder}
          aria-label={target.label}
          className="h-10 w-80 rounded border border-border-light bg-card px-3 text-[13px] text-text-main transition-colors placeholder:text-text-faint hover:border-sage-hover focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
        />
      </form>

      <div className="flex shrink-0 items-center gap-3">
        <span
          className="flex size-8 items-center justify-center rounded-full bg-surface-subtle text-[11px] font-semibold text-text-muted"
          title="Oturumdaki kullanıcı"
        >
          {userInitials}
        </span>

        <button
          type="button"
          onClick={handleSignOut}
          disabled={isSigningOut}
          className="rounded px-2 py-1 text-[13px] text-text-muted transition-colors hover:text-text-main disabled:opacity-50"
        >
          {isSigningOut ? "Çıkılıyor…" : "Çıkış"}
        </button>
      </div>
    </header>
  );
}
