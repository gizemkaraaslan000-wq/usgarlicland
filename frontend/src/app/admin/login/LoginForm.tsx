"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { DASHBOARD_PATH } from "@/lib/auth";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      // Backend'e DOĞRUDAN gidilmez: araya kendi Route Handler'ımız girer ve
      // jetonları httpOnly çereze yazar. Böylece jeton tarayıcı JavaScript'ine
      // hiç düşmez (bkz. lib/auth.ts mimari notu).
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const problem = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;

        setError(problem?.error ?? "Giriş başarısız.");
        return;
      }

      // Yalnızca kendi sitemizdeki göreli yollara dönülür — açık yönlendirme
      // açığı bırakmamak için mutlak URL kabul edilmez.
      const next = searchParams.get("next");
      const target =
        next && next.startsWith("/") && !next.startsWith("//")
          ? next
          : DASHBOARD_PATH;

      router.replace(target);
      router.refresh();
    } catch {
      setError("Sunucuya ulaşılamadı. Backend çalışıyor mu?");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
      <Field label="E-posta" htmlFor="email">
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-11 w-full rounded border border-border-light bg-card px-3 text-[14px] text-text-main outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-deep"
        />
      </Field>

      <Field label="Şifre" htmlFor="password">
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-11 w-full rounded border border-border-light bg-card px-3 text-[14px] text-text-main outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-deep"
        />
      </Field>

      {searchParams.get("changed") === "1" && !error && (
        <p role="status" className="rounded border border-status-success-fg/30 bg-status-success-bg px-3 py-2 text-[12px] text-status-success-fg">
          Şifreniz değişti. Yeni şifrenizle giriş yapın.
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded border border-status-danger-fg/30 bg-status-danger-bg px-3 py-2 text-[12px] text-status-danger-fg"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="h-11 rounded bg-sage-deep text-[14px] font-medium text-white transition-opacity hover:opacity-95 disabled:opacity-60"
      >
        {isSubmitting ? "Giriş yapılıyor…" : "Giriş yap"}
      </button>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      {/* Etiket input'un ÜSTÜNDE — placeholder etiket yerine kullanılmaz,
          yazmaya başlayınca kaybolan bir etiket erişilebilir değildir. */}
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
      >
        {label}
      </label>
      {children}
    </div>
  );
}
