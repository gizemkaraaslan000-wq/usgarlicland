import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Giriş · US Garlic Land",
};

/**
 * Panel girişi.
 *
 * Kabuk (sidebar/topbar) YOKTUR: kimliği doğrulanmamış kullanıcıya panelin
 * yapısını göstermek hem anlamsız hem gereksiz bilgi sızıntısıdır. Bu yüzden
 * sayfa (panel) route group'unun dışındadır.
 */
export default function LoginPage() {
  return (
    <main className="admin-surface flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-sage-deep">
            US Garlic Land
          </p>
          <p className="mt-1 text-[12px] text-text-muted">
            İhracat Yönetim Portalı
          </p>
        </div>

        <div className="rounded-lg border border-border-light bg-card p-6">
          <h1 className="text-[18px] font-semibold text-text-main">Giriş</h1>
          <p className="mt-1 text-[13px] text-text-muted">
            Panele erişmek için hesabınızla giriş yapın.
          </p>

          <Suspense fallback={null}>
            <LoginForm />
          </Suspense>
        </div>

        <p className="mt-4 text-center text-[11px] text-text-muted">
          Taşköprü / Kastamonu, Türkiye
        </p>
      </div>
    </main>
  );
}
