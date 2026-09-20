"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  CategoryDeleteBlock,
  CategoryDetail,
  CategoryNode,
  LanguageDto,
  UpsertCategoryBody,
} from "@/lib/api-types";
import { ICON_KEYS } from "@/components/icons/IconSet";
import { MediaPicker } from "../library/MediaPicker";
import { readProblem } from "../rfq/readProblem";

/**
 * Kategori ağacı — kasa: Urun-Kategorileri §6.
 *
 * ── AĞAÇ GÖRÜNÜMÜ ZORUNLU ────────────────────────────────────────────────
 * Kasa §6: "Ağaç görünümü bu modülde ZORUNLUDUR; 22 kategorilik düz bir
 * liste hiyerarşiyi gizler." Alt kategoriler girintili çiziliyor.
 *
 * ── SÜRÜKLE-BIRAK YERİNE DÜĞME ───────────────────────────────────────────
 * Menüler ve videolardaki aynı gerekçe: düğmeler klavyeyle çalışır ve ekran
 * okuyucuya anlaşılır. Eksik §12 raporunda.
 *
 * ── İKİ ANA SAYFA BAYRAĞI AYRI ANLATILIR ─────────────────────────────────
 * Kasa §4.5: "İkisi farklı şeydir ve panelde AÇIKÇA AYIRT EDİLMELİDİR —
 * kaynak projede isimleri (`anasayfa`, `anasayfa_grup`) bunu anlatmıyor."
 * Burada her kutunun altında ne yaptığı yazılı.
 */
export function CategoryEditor({
  tree,
  languages,
}: {
  tree: CategoryNode[];
  languages: LanguageDto[];
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [editing, setEditing] = useState<CategoryDetail | null>(null);
  const [addingUnder, setAddingUnder] = useState<number | null | "root">(null);

  const anyBusy = busy || isRefreshing;

  async function call(url: string, init: RequestInit): Promise<Response | null> {
    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch(url, init);

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return null;
      }

      return response;
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? `İşlem başarısız: ${e.message}` : "İşlem başarısız.",
      });
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function openEditor(id: number) {
    const response = await call(`/api/backend/api/categories/${id}`, { method: "GET" });
    if (!response) return;

    setAddingUnder(null);
    setEditing((await response.json()) as CategoryDetail);
  }

  async function move(id: number, direction: string) {
    const ok = await call(`/api/backend/api/categories/${id}/move?direction=${direction}`, {
      method: "POST",
    });
    if (ok) startRefresh(() => router.refresh());
  }

  async function remove(node: CategoryNode) {
    /*
     * Kasa §3: alt kategorisi veya ürünü olan kategori silinemez. Engeli
     * ÖNCE soruyoruz ki operatör onay penceresinden sonra hata almasın.
     */
    const response = await call(`/api/backend/api/categories/${node.id}/delete-block`, {
      method: "GET",
    });
    if (!response) return;

    const block = (await response.json()) as CategoryDeleteBlock;

    if (block.childCount > 0 || block.productCount > 0) {
      setMessage({
        tone: "error",
        text:
          `"${node.title ?? node.slug}" silinemez: ${block.childCount} alt kategori ve `
          + `${block.productCount} ürün bu kategoriye bağlı. Önce onları taşıyın.`,
      });
      return;
    }

    if (!window.confirm(`"${node.title ?? node.slug}" silinecek.`)) return;

    const ok = await call(`/api/backend/api/categories/${node.id}`, { method: "DELETE" });
    if (ok) {
      setEditing(null);
      startRefresh(() => router.refresh());
    }
  }

  async function save(body: UpsertCategoryBody, id: number | null) {
    const ok = await call(
      id ? `/api/backend/api/categories/${id}` : "/api/backend/api/categories",
      {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );

    if (!ok) return;

    setEditing(null);
    setAddingUnder(null);
    setMessage({ tone: "ok", text: "Kaydedildi" });
    startRefresh(() => router.refresh());
  }

  /** Ağacı düzleştirir ama DERİNLİĞİ TAŞIR — girinti buradan geliyor. */
  const rows = flatten(tree, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          role={message?.tone === "error" ? "alert" : "status"}
          className={`flex items-center gap-2 text-[12px] ${
            message?.tone === "error"
              ? "text-status-danger-fg"
              : message
                ? "text-status-success-fg"
                : "text-text-muted"
          }`}
        >
          {message && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />}
          {message?.text ?? (isRefreshing ? "Yenileniyor…" : " ")}
        </p>

        <button
          type="button"
          disabled={anyBusy}
          onClick={() => {
            setEditing(null);
            setAddingUnder("root");
          }}
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Yeni kategori
        </button>
      </div>

      {rows.length === 0 ? (
        <p className="rounded border border-border-light bg-card px-6 py-12 text-center text-[13px] text-text-muted">
          Henüz kategori yok.
        </p>
      ) : (
        <ul className="divide-y divide-row-rule rounded border border-border-light bg-card">
          {rows.map(({ node, depth }) => (
            <li
              key={node.id}
              className="flex flex-wrap items-center gap-3 px-4 py-2.5"
              style={{ paddingInlineStart: `${16 + depth * 28}px` }}
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-medium text-text-main">
                    {node.title ?? <span className="text-status-danger-fg">Başlıksız</span>}
                  </span>

                  {!node.isActive && <Badge tone="muted">pasif</Badge>}

                  {/* Kasa §4.3: üstü pasifse bu da sitede görünmez. */}
                  {node.hiddenByParent && node.isActive && (
                    <Badge tone="warning">üst kategori pasif — sitede görünmüyor</Badge>
                  )}

                  {node.showOnHome && <Badge tone="muted">ana sayfada kart</Badge>}
                  {node.showAsGroup && <Badge tone="muted">ana sayfada ürün bloğu</Badge>}

                  {node.filledLanguageCount < node.languageCount && (
                    <Badge tone="warning">
                      {node.languageCount - node.filledLanguageCount} dil eksik
                    </Badge>
                  )}
                </span>

                <span className="mt-0.5 block text-[11px] text-text-muted">
                  <span className="font-mono">/{node.slug}</span>
                  {" · "}
                  {/* Kasa §4.6: ürün sayısı panelde görünmeli. */}
                  {node.totalProductCount} ürün
                  {node.totalProductCount !== node.directProductCount &&
                    ` (${node.directProductCount} doğrudan)`}
                </span>
              </span>

              <span className="flex shrink-0 items-center gap-1">
                <IconButton label="Yukarı" disabled={anyBusy} onClick={() => move(node.id, "up")}>
                  ↑
                </IconButton>
                <IconButton label="Aşağı" disabled={anyBusy} onClick={() => move(node.id, "down")}>
                  ↓
                </IconButton>
                <IconButton
                  label="Alt seviyeye al"
                  disabled={anyBusy}
                  onClick={() => move(node.id, "indent")}
                >
                  →
                </IconButton>
                <IconButton
                  label="Üst seviyeye çıkar"
                  disabled={anyBusy || depth === 0}
                  onClick={() => move(node.id, "outdent")}
                >
                  ←
                </IconButton>

                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => {
                    setEditing(null);
                    setAddingUnder(node.id);
                  }}
                  className="h-8 rounded border border-border-light px-2.5 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
                >
                  Alt kategori
                </button>

                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => openEditor(node.id)}
                  className="h-8 rounded border border-border-light px-2.5 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
                >
                  Düzenle
                </button>

                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => remove(node)}
                  className="h-8 rounded border border-status-danger-fg/40 px-2.5 text-[12px] text-status-danger-fg hover:bg-status-danger-bg disabled:opacity-50"
                >
                  Sil
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {(editing || addingUnder !== null) && (
        <CategoryForm
          category={editing}
          parentId={addingUnder === "root" || addingUnder === null ? null : addingUnder}
          languages={languages}
          busy={anyBusy}
          onCancel={() => {
            setEditing(null);
            setAddingUnder(null);
          }}
          onSave={save}
        />
      )}
    </div>
  );
}

function flatten(nodes: CategoryNode[], depth: number): { node: CategoryNode; depth: number }[] {
  return nodes.flatMap((node) => [{ node, depth }, ...flatten(node.children, depth + 1)]);
}

function Badge({ tone, children }: { tone: "muted" | "warning"; children: React.ReactNode }) {
  return (
    <span
      className={`rounded-badge px-1.5 py-0.5 text-[10px] font-semibold ${
        tone === "warning"
          ? "bg-status-warning-bg text-status-warning-fg"
          : "bg-surface-subtle text-text-muted"
      }`}
    >
      {children}
    </span>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="h-8 w-8 rounded border border-border-light text-[13px] text-text-main hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span aria-hidden>{children}</span>
    </button>
  );
}

/* ── Form ──────────────────────────────────────────────────────────────── */

function CategoryForm({
  category,
  parentId,
  languages,
  busy,
  onCancel,
  onSave,
}: {
  category: CategoryDetail | null;
  parentId: number | null;
  languages: LanguageDto[];
  busy: boolean;
  onCancel: () => void;
  onSave: (body: UpsertCategoryBody, id: number | null) => void;
}) {
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [iconName, setIconName] = useState(category?.iconName ?? "");
  const [coverId, setCoverId] = useState<number | null>(category?.coverMediaAssetId ?? null);
  const [isActive, setIsActive] = useState(category?.isActive ?? true);
  const [showOnHome, setShowOnHome] = useState(category?.showOnHome ?? false);
  const [showAsGroup, setShowAsGroup] = useState(category?.showAsGroup ?? false);
  const [groupSortOrder, setGroupSortOrder] = useState(String(category?.groupSortOrder ?? 0));

  const [texts, setTexts] = useState(() =>
    languages.map((l) => {
      const existing = category?.texts.find((t) => t.languageId === l.id);
      return {
        languageId: l.id,
        languageName: l.nativeName,
        isRtl: l.isRtl,
        title: existing?.title ?? "",
        metaDescription: existing?.metaDescription ?? "",
      };
    }),
  );

  const inputClass =
    "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle";
  const labelClass =
    "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

  const hasTitle = texts.some((t) => t.title.trim().length > 0);

  return (
    <section className="rounded border border-sage-deep/40 bg-card p-5">
      <h3 className="text-[14px] font-semibold text-text-main">
        {category ? "Kategoriyi düzenle" : parentId === null ? "Yeni kategori" : "Yeni alt kategori"}
      </h3>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {texts.map((text, index) => (
          <div key={text.languageId}>
            <label className={labelClass} htmlFor={`category-title-${text.languageId}`}>
              Ad · {text.languageName}
            </label>
            <input
              id={`category-title-${text.languageId}`}
              type="text"
              maxLength={200}
              value={text.title}
              disabled={busy}
              dir={text.isRtl ? "rtl" : "ltr"}
              onChange={(e) =>
                setTexts(texts.map((t, i) => (i === index ? { ...t, title: e.target.value } : t)))
              }
              className={inputClass}
            />
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="category-slug" className={labelClass}>
            Adres
          </label>
          <input
            id="category-slug"
            type="text"
            maxLength={80}
            value={slug}
            disabled={busy}
            placeholder="fileli-sarimsak"
            onChange={(e) => setSlug(e.target.value)}
            className={`${inputClass} font-mono`}
          />
          <p className="mt-1 text-[11px] text-text-muted">
            Boş bırakılırsa addan türetilir.
          </p>
        </div>

        <div>
          <label htmlFor="category-icon" className={labelClass}>
            İkon (isteğe bağlı)
          </label>
          <select
            id="category-icon"
            value={iconName}
            disabled={busy}
            onChange={(e) => setIconName(e.target.value)}
            className={inputClass}
          >
            <option value="">— yok —</option>
            {ICON_KEYS.map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-text-muted">
            Menüde kullanılır. Kapalı küme: serbest metin kabul edilmez, yoksa menüde
            boş bir kutu çizilirdi.
          </p>
        </div>

        <div className="md:col-span-2">
          <MediaPicker
            kind="Image"
            label="Kategori görseli (isteğe bağlı)"
            value={coverId}
            disabled={busy}
            onChange={setCoverId}
          />
          <p className="mt-1 text-[11px] text-text-muted">
            Ana sayfadaki kategori kartında kullanılır. İkon menüde, görsel kartta —
            ikisi farklı iştir.
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        <label className="flex items-start gap-2.5 text-[13px] text-text-main">
          <input
            type="checkbox"
            checked={isActive}
            disabled={busy}
            onChange={(e) => setIsActive(e.target.checked)}
            className="mt-0.5 size-4 accent-sage-deep"
          />
          <span>
            Yayında
            <span className="mt-0.5 block text-[11px] text-text-muted">
              Kapatırsanız <span className="font-medium">alt kategorileri ve ürünleri de</span>{" "}
              sitede görünmez olur.
            </span>
          </span>
        </label>

        {/* Kasa §4.5: iki bayrak FARKLI şeyler; ayrımı yazıyla anlatılıyor. */}
        <label className="flex items-start gap-2.5 text-[13px] text-text-main">
          <input
            type="checkbox"
            checked={showOnHome}
            disabled={busy}
            onChange={(e) => setShowOnHome(e.target.checked)}
            className="mt-0.5 size-4 accent-sage-deep"
          />
          <span>
            Ana sayfada KART olarak göster
            <span className="mt-0.5 block text-[11px] text-text-muted">
              Kategorinin kendisi bir kart olarak çıkar; tıklayan kategori listesine gider.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-2.5 text-[13px] text-text-main">
          <input
            type="checkbox"
            checked={showAsGroup}
            disabled={busy}
            onChange={(e) => setShowAsGroup(e.target.checked)}
            className="mt-0.5 size-4 accent-sage-deep"
          />
          <span>
            Ana sayfada bu kategorinin ÜRÜNLERİNİ blok olarak göster
            <span className="mt-0.5 block text-[11px] text-text-muted">
              Yukarıdakinden farklı: kategori değil, içindeki ürünler listelenir.
            </span>
          </span>
        </label>

        {showAsGroup && (
          <div className="max-w-[200px]">
            <label htmlFor="category-group-order" className={labelClass}>
              Blok sırası
            </label>
            <input
              id="category-group-order"
              type="number"
              value={groupSortOrder}
              disabled={busy}
              onChange={(e) => setGroupSortOrder(e.target.value)}
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="h-9 rounded border border-border-light px-3 text-[13px] font-medium text-text-main hover:bg-surface-subtle disabled:opacity-50"
        >
          Vazgeç
        </button>
        <button
          type="button"
          disabled={busy || !hasTitle}
          title={hasTitle ? undefined : "En az bir dilde ad girilmelidir."}
          onClick={() =>
            onSave(
              {
                slug: slug.trim() || null,
                parentCategoryId: category ? category.parentCategoryId : parentId,
                iconName: iconName || null,
                coverMediaAssetId: coverId,
                isActive,
                showOnHome,
                showAsGroup,
                groupSortOrder: Number.parseInt(groupSortOrder, 10) || 0,
                texts: texts.map((t) => ({
                  languageId: t.languageId,
                  title: t.title.trim() || null,
                  metaDescription: t.metaDescription.trim() || null,
                })),
              },
              category?.id ?? null,
            )
          }
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Kaydet
        </button>
      </div>
    </section>
  );
}
