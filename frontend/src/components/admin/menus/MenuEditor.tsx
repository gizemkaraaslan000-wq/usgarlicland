"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  LanguageDto,
  MenuItemNode,
  MenuLocation,
  MenuTargetCatalog,
  MenuTargetType,
  MenuTree,
  UpsertMenuItemBody,
} from "@/lib/api-types";
import { readProblem } from "../rfq/readProblem";

/**
 * Menü düzenleyici — kasa: Header-Menu §6, Footer-Menu §6.
 *
 * ── AĞAÇ GÖRÜNÜMÜ ────────────────────────────────────────────────────────
 * Kasa §6: "Düz liste hiyerarşiyi gizler." Alt öğeler girintili çiziliyor ve
 * üst menüde açılır, alt menüde SÜTUN oldukları ekranda yazılı.
 *
 * ── SÜRÜKLE-BIRAK YOK, DÜĞME VAR ─────────────────────────────────────────
 * Kasa §6 sürükle-bırak istiyor. Panelin hiçbir yerinde yok; mevcut kalıp
 * (Vitrin İçeriği) yukarı/aşağı düğmeleri ve buraya da o alındı, üstüne
 * seviye değiştiren iki düğme eklendi. Gerekçe: düğmeler klavyeyle çalışır
 * ve ekran okuyucuya anlaşılır; sürükle-bırak ikisini de AYRICA çözmek
 * zorunda ve bu modül için o maliyet gerekmiyordu. Eksik §12 raporunda.
 */
export function MenuEditor({
  tree,
  targets,
  languages,
}: {
  tree: MenuTree;
  targets: MenuTargetCatalog;
  languages: LanguageDto[];
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [editing, setEditing] = useState<MenuItemNode | null>(null);
  const [addingUnder, setAddingUnder] = useState<number | null | "root">(null);

  const anyBusy = busy || isRefreshing;

  async function call(url: string, init: RequestInit): Promise<boolean> {
    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch(url, init);

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return false;
      }

      startRefresh(() => router.refresh());
      return true;
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? `İşlem başarısız: ${e.message}` : "İşlem başarısız.",
      });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const move = (id: number, direction: string) =>
    call(`/api/backend/api/menus/${id}/move`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ direction }),
    });

  async function remove(item: MenuItemNode) {
    const childNote =
      item.children.length > 0
        ? `\n\nAltındaki ${item.children.length} öğe de silinecek.`
        : "";

    const title = item.texts.find((t) => t.title.trim())?.title ?? "Bu öğe";
    if (!window.confirm(`"${title}" menüden silinecek.${childNote}`)) return;

    await call(`/api/backend/api/menus/${item.id}`, { method: "DELETE" });
  }

  async function save(body: UpsertMenuItemBody, id: number | null) {
    const ok = await call(id ? `/api/backend/api/menus/${id}` : "/api/backend/api/menus", {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (ok) {
      setEditing(null);
      setAddingUnder(null);
      setMessage({ tone: "ok", text: "Kaydedildi" });
    }
  }

  const rows = tree.items.flatMap((item) => [
    { item, depth: 0 },
    ...item.children.map((child) => ({ item: child, depth: 1 })),
  ]);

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
          {tree.location === "Footer" ? "Yeni sütun" : "Yeni öğe"}
        </button>
      </div>

      {rows.length === 0 ? (
        <p className="rounded border border-border-light bg-card px-6 py-12 text-center text-[13px] text-text-muted">
          Bu menüde henüz öğe yok.
        </p>
      ) : (
        <ul className="divide-y divide-row-rule rounded border border-border-light bg-card">
          {rows.map(({ item, depth }) => {
            const title = item.texts.find((t) => t.title.trim())?.title ?? "";
            const missing = item.texts.filter((t) => !t.title.trim()).length;

            return (
              <li
                key={item.id}
                className="flex flex-wrap items-center gap-3 px-4 py-2.5"
                style={{ paddingInlineStart: `${16 + depth * 28}px` }}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-medium text-text-main">
                      {title || <span className="text-status-danger-fg">Başlıksız</span>}
                    </span>

                    {!item.isPublished && (
                      <span className="rounded-badge bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold text-text-muted">
                        yayında değil
                      </span>
                    )}

                    {/* Kasa §4.2'nin karşılığı: hedefi çözülemeyen öğe KIRIKTIR. */}
                    {item.url === null && item.targetType !== "Heading" && (
                      <span className="rounded-badge bg-status-danger-bg px-1.5 py-0.5 text-[10px] font-semibold text-status-danger-fg">
                        kırık bağlantı
                      </span>
                    )}

                    {item.isMegaMenu && (
                      <span className="rounded-badge bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold text-text-muted">
                        mega menü
                      </span>
                    )}

                    {missing > 0 && (
                      <span className="rounded-badge bg-status-warning-bg px-1.5 py-0.5 text-[10px] font-semibold text-status-warning-fg">
                        {missing} dil eksik
                      </span>
                    )}
                  </span>

                  <span className="mt-0.5 block text-[11px] text-text-muted">
                    {item.targetLabel}
                    {item.url && <span className="ms-2 font-mono">{item.url}</span>}
                  </span>
                </span>

                <span className="flex shrink-0 items-center gap-1">
                  <IconButton label="Yukarı" disabled={anyBusy} onClick={() => move(item.id, "up")}>
                    ↑
                  </IconButton>
                  <IconButton label="Aşağı" disabled={anyBusy} onClick={() => move(item.id, "down")}>
                    ↓
                  </IconButton>
                  <IconButton
                    label="Alt seviyeye al"
                    disabled={anyBusy || depth > 0}
                    onClick={() => move(item.id, "indent")}
                  >
                    →
                  </IconButton>
                  <IconButton
                    label="Üst seviyeye çıkar"
                    disabled={anyBusy || depth === 0}
                    onClick={() => move(item.id, "outdent")}
                  >
                    ←
                  </IconButton>

                  {depth === 0 && (
                    <button
                      type="button"
                      disabled={anyBusy}
                      onClick={() => {
                        setEditing(null);
                        setAddingUnder(item.id);
                      }}
                      className="h-8 rounded border border-border-light px-2.5 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
                    >
                      Alt öğe
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={anyBusy}
                    onClick={() => {
                      setAddingUnder(null);
                      setEditing(item);
                    }}
                    className="h-8 rounded border border-border-light px-2.5 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
                  >
                    Düzenle
                  </button>

                  <button
                    type="button"
                    disabled={anyBusy}
                    onClick={() => remove(item)}
                    className="h-8 rounded border border-status-danger-fg/40 px-2.5 text-[12px] text-status-danger-fg hover:bg-status-danger-bg disabled:opacity-50"
                  >
                    Sil
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {(editing || addingUnder !== null) && (
        <MenuItemForm
          location={tree.location}
          item={editing}
          parentId={addingUnder === "root" || addingUnder === null ? null : addingUnder}
          targets={targets}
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

/* ── Öğe formu ─────────────────────────────────────────────────────────── */

function MenuItemForm({
  location,
  item,
  parentId,
  targets,
  languages,
  busy,
  onCancel,
  onSave,
}: {
  location: MenuLocation;
  item: MenuItemNode | null;
  parentId: number | null;
  targets: MenuTargetCatalog;
  languages: LanguageDto[];
  busy: boolean;
  onCancel: () => void;
  onSave: (body: UpsertMenuItemBody, id: number | null) => void;
}) {
  const [targetType, setTargetType] = useState<MenuTargetType>(item?.targetType ?? "Route");
  const [routeKey, setRouteKey] = useState(item?.routeKey ?? targets.routes[0]?.key ?? "");
  const [pageId, setPageId] = useState<string>(item?.pageId ? String(item.pageId) : "");
  const [externalUrl, setExternalUrl] = useState(item?.externalUrl ?? "");
  const [openInNewTab, setOpenInNewTab] = useState(item?.openInNewTab ?? false);
  const [isMegaMenu, setIsMegaMenu] = useState(item?.isMegaMenu ?? false);
  const [isPublished, setIsPublished] = useState(item?.isPublished ?? true);

  const [titles, setTitles] = useState<Record<number, string>>(() =>
    Object.fromEntries(
      languages.map((l) => [l.id, item?.texts.find((t) => t.languageId === l.id)?.title ?? ""]),
    ),
  );

  const inputClass =
    "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle";
  const labelClass =
    "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

  const hasTitle = Object.values(titles).some((t) => t.trim().length > 0);

  function submit() {
    onSave(
      {
        location,
        parentId: item ? null : parentId,
        targetType,
        pageId: targetType === "Page" ? Number.parseInt(pageId, 10) || null : null,
        routeKey: targetType === "Route" ? routeKey : null,
        externalUrl: targetType === "External" ? externalUrl.trim() : null,
        openInNewTab,
        isMegaMenu,
        isPublished,
        texts: languages.map((l) => ({
          languageId: l.id,
          title: titles[l.id]?.trim() || null,
        })),
      },
      item?.id ?? null,
    );
  }

  return (
    <section className="rounded border border-sage-deep/40 bg-card p-5">
      <h3 className="text-[14px] font-semibold text-text-main">
        {item ? "Öğeyi düzenle" : parentId === null ? "Yeni öğe" : "Yeni alt öğe"}
      </h3>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="menu-target-type" className={labelClass}>
            Hedef tipi
          </label>
          <select
            id="menu-target-type"
            value={targetType}
            disabled={busy}
            onChange={(e) => setTargetType(e.target.value as MenuTargetType)}
            className={inputClass}
          >
            <option value="Route">Sitenin sabit sayfası</option>
            <option value="Page">Serbest sayfa</option>
            <option value="External">Dış bağlantı</option>
            <option value="Heading">Başlık (bağlantısız)</option>
          </select>
          <p className="mt-1 text-[11px] leading-5 text-text-muted">
            Adres KAYDEDİLMEZ, hedeften üretilir. Sayfanın adresi değişirse menü
            kendiliğinden güncel kalır.
          </p>
        </div>

        <div>
          {targetType === "Route" && (
            <>
              <label htmlFor="menu-route" className={labelClass}>
                Sayfa
              </label>
              <select
                id="menu-route"
                value={routeKey}
                disabled={busy}
                onChange={(e) => setRouteKey(e.target.value)}
                className={inputClass}
              >
                {targets.routes.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label} — {r.path}
                  </option>
                ))}
              </select>
            </>
          )}

          {targetType === "Page" && (
            <>
              <label htmlFor="menu-page" className={labelClass}>
                Serbest sayfa
              </label>
              {targets.pages.length === 0 ? (
                <p className="rounded border border-status-warning-fg/30 bg-status-warning-bg px-3 py-2 text-[12px] leading-5 text-status-warning-fg">
                  Henüz serbest sayfa yok. Önce Serbest Sayfalar ekranından bir sayfa
                  oluşturun.
                </p>
              ) : (
                <select
                  id="menu-page"
                  value={pageId}
                  disabled={busy}
                  onChange={(e) => setPageId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Seçiniz…</option>
                  {targets.pages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.internalName} — /{p.slug}
                      {p.isPublished ? "" : " (yayında değil)"}
                    </option>
                  ))}
                </select>
              )}
            </>
          )}

          {targetType === "External" && (
            <>
              <label htmlFor="menu-url" className={labelClass}>
                Dış adres
              </label>
              <input
                id="menu-url"
                type="url"
                maxLength={500}
                value={externalUrl}
                disabled={busy}
                placeholder="https://…"
                onChange={(e) => setExternalUrl(e.target.value)}
                className={inputClass}
              />
            </>
          )}

          {targetType === "Heading" && (
            <p className="pt-6 text-[12px] leading-5 text-text-muted">
              {location === "Footer"
                ? "Altbilgide bir SÜTUN başlığı olur; bağlantıları alt öğe olarak eklenir."
                : "Tıklanamaz başlık; alt öğeleri açılır menüde görünür."}
            </p>
          )}
        </div>
      </div>

      {/* ── Başlıklar ── */}
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {languages.map((l) => (
          <div key={l.id}>
            <label htmlFor={`menu-title-${l.id}`} className={labelClass}>
              Başlık · {l.nativeName}
            </label>
            <input
              id={`menu-title-${l.id}`}
              type="text"
              maxLength={200}
              value={titles[l.id] ?? ""}
              disabled={busy}
              dir={l.isRtl ? "rtl" : "ltr"}
              onChange={(e) => setTitles({ ...titles, [l.id]: e.target.value })}
              className={inputClass}
            />
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-5">
        <label className="flex items-center gap-2 text-[13px] text-text-main">
          <input
            type="checkbox"
            checked={isPublished}
            disabled={busy}
            onChange={(e) => setIsPublished(e.target.checked)}
            className="size-4 accent-sage-deep"
          />
          Yayında
        </label>

        <label className="flex items-center gap-2 text-[13px] text-text-main">
          <input
            type="checkbox"
            checked={openInNewTab}
            disabled={busy || targetType === "Heading"}
            onChange={(e) => setOpenInNewTab(e.target.checked)}
            className="size-4 accent-sage-deep"
          />
          Yeni sekmede açılsın
        </label>

        {location === "Header" && (
          <label className="flex items-center gap-2 text-[13px] text-text-main">
            <input
              type="checkbox"
              checked={isMegaMenu}
              disabled={busy}
              onChange={(e) => setIsMegaMenu(e.target.checked)}
              className="size-4 accent-sage-deep"
            />
            Mega menü
            <span className="text-[11px] text-text-muted">
              (en az 4 alt öğe yoksa normal açılır menü olarak çizilir)
            </span>
          </label>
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
          onClick={submit}
          disabled={busy || !hasTitle}
          title={hasTitle ? undefined : "En az bir dilde başlık girilmelidir."}
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Kaydet
        </button>
      </div>
    </section>
  );
}
