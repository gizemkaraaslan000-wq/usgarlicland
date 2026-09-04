"use client";

import { useEffect, useState } from "react";

/**
 * Ürün detayının bölüm menüsü.
 *
 * NEDEN İSTEMCİ BİLEŞENİ: aktif bölümü kaydırma konumundan okumak gerekiyor.
 * Gezinme kendisi JavaScript'e bağlı DEĞİL — bağlantılar gerçek çapa (#id)
 * ve hedeflerde scroll-mt var; script yüklenmese de menü çalışır. İstemci
 * kodu yalnızca "şu an neredeyim" vurgusunu ekler.
 */

export type SectionFill = "full" | "partial" | "empty";

export interface NavSection {
  id: string;
  label: string;
  fill: SectionFill;
  /** Nokta üzerindeki açıklama — renk tek taşıyıcı olmasın diye. */
  fillTitle: string;
}

/**
 * 6px doluluk noktası.
 * dolu = moss dolgu · kısmi = ochre dolgu · boş = içi boş, 1px halka.
 * "Boş" bilinçli olarak renksiz: kırmızıya benzeyen bir uyarı, henüz
 * toplanmamış veriyi hata gibi gösterirdi.
 */
function FillDot({ fill, title }: { fill: SectionFill; title: string }) {
  const style =
    fill === "full"
      ? "bg-sage-deep border-sage-deep"
      : fill === "partial"
        ? "bg-status-warning-fg border-status-warning-fg"
        : "border-border-light bg-transparent";

  return (
    <span
      title={title}
      aria-label={title}
      role="img"
      className={`size-1.5 shrink-0 rounded-full border ${style}`}
    />
  );
}

export function SectionNav({ sections }: { sections: NavSection[] }) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? "");

  useEffect(() => {
    const targets = sections
      .map((section) => document.getElementById(section.id))
      .filter((element): element is HTMLElement => element !== null);

    if (targets.length === 0) return;

    /*
     * rootMargin üstten -72px: yapışkan topbar'ın altındaki ilk görünür bölüm
     * "aktif" sayılır. Alttan -55%: sayfa sonunda son bölüm menüde yanmadan
     * kalmasın diye pencerenin üst yarısı ölçüt alınır.
     */
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-72px 0px -55% 0px", threshold: 0 },
    );

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav
      aria-label="Bölümler"
      className="hidden w-[200px] shrink-0 self-start lg:sticky lg:top-[72px] lg:block"
    >
      <ul className="flex flex-col">
        {sections.map((section) => {
          const isActive = section.id === activeId;

          return (
            <li key={section.id} className="relative">
              {/* Aktif bölümün solunda 2px sage-deep ray */}
              {isActive && (
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 w-[2px] bg-sage-deep"
                />
              )}

              <a
                href={`#${section.id}`}
                aria-current={isActive ? "true" : undefined}
                className={[
                  "flex items-center gap-2 py-2 pl-3 pr-2 text-[13px]",
                  "transition-colors duration-[120ms] hover:text-text-main",
                  "focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2",
                  isActive
                    ? "font-semibold text-text-main"
                    : "text-text-muted",
                ].join(" ")}
              >
                <FillDot fill={section.fill} title={section.fillTitle} />
                <span className="min-w-0 flex-1">{section.label}</span>
              </a>
            </li>
          );
        })}
      </ul>

      <p className="mt-4 border-t border-border-light pl-3 pt-3 text-[11px] leading-relaxed text-text-muted">
        Nokta doluluğu: dolu bölümde tüm alanlar girilmiş, ochre bölümde bir
        kısmı, içi boş halkada hiçbiri.
      </p>
    </nav>
  );
}
