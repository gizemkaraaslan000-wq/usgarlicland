"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Breadcrumb, type Crumb } from "./Breadcrumb";

/**
 * Üst çubuk: solda kırıntı yolu + sayfa başlığı, ortada arama, sağda kullanıcı.
 *
 * Bildirim çanında KIRMIZI NOKTA YOKTUR (DESIGN_SYSTEM.md §10). Panel günde bir
 * özet gönderir, talep başına anlık bildirim değil — sürekli yanan bir nokta
 * operatörü kısa sürede körleştirir.
 */

interface TopbarProps {
  title: string;
  crumbs: Crumb[];
  userInitials: string;
}

export function Topbar({ title, crumbs, userInitials }: TopbarProps) {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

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

      {/* Arama henüz bağlı değil: arayacak ikinci bir ekran yok.
          Görünür ama devre dışı — sahte sonuç döndürmektense dürüst durur. */}
      <div className="hidden lg:block">
        <input
          type="search"
          disabled
          placeholder="Firma, ülke veya RFQ no ara"
          aria-label="Arama (henüz aktif değil)"
          className="h-10 w-80 rounded border border-border-light bg-surface-subtle px-3 text-[13px] text-text-muted placeholder:text-text-faint disabled:cursor-not-allowed"
        />
      </div>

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
