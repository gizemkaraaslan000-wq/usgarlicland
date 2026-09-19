"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  CatalogItem,
  CatalogTargetType,
  PhotoAlbumDetail,
  PhotoAlbumListItem,
  UpsertCatalogBody,
  UpsertPhotoAlbumBody,
} from "@/lib/api-types";
import { assetUrl } from "@/lib/public-api";
import { readProblem } from "../rfq/readProblem";
import { MediaPicker } from "./MediaPicker";

/**
 * Kataloglar ve Foto Galeri yöneticisi.
 *
 * Yazma yolu projedeki diğer panel ekranlarıyla aynı: BFF vekili, sonra
 * router.refresh(). Dosya YÜKLENMEZ; medya kitaplığından seçilir.
 *
 * Albüm fotoğrafları AYRI bir ekranda değil, albüm satırı genişletilerek
 * yönetilir: içerikçi albümü açıp fotoğrafları görmek için sayfa değiştirmek
 * zorunda kalmaz ve "boş albüm" durumu gözünün önünde kalır.
 */

const CONTROL =
  "w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main " +
  "transition-colors duration-[120ms] placeholder:text-text-faint " +
  "focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 " +
  "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-text-muted";

/* ══════════════════════ Kataloglar ══════════════════════ */

interface CatalogForm {
  title: string;
  coverMediaAssetId: number | null;
  targetType: CatalogTargetType;
  fileMediaAssetId: number | null;
  linkUrl: string;
  languageId: string;
  isPublished: boolean;
}

const EMPTY_CATALOG: CatalogForm = {
  title: "",
  coverMediaAssetId: null,
  targetType: "File",
  fileMediaAssetId: null,
  linkUrl: "",
  languageId: "",
  isPublished: false,
};

export function CatalogManager({
  rows,
  languages,
}: {
  rows: CatalogItem[];
  languages: { id: number; code: string; name: string }[];
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<CatalogForm>(EMPTY_CATALOG);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const anyBusy = busy || isRefreshing;

  function openEdit(row: CatalogItem) {
    setEditing(row.id);
    setForm({
      title: row.title ?? "",
      coverMediaAssetId: row.coverMediaAssetId,
      targetType: row.targetType,
      fileMediaAssetId: row.fileMediaAssetId,
      linkUrl: row.linkUrl ?? "",
      languageId: row.languageId === null ? "" : String(row.languageId),
      isPublished: row.isPublished,
    });
    setError(null);
  }

  async function save() {
    setBusy(true);
    setError(null);

    const isNew = editing === "new";
    const body: UpsertCatalogBody = {
      title: form.title.trim(),
      // Sunucu 1'den küçük kimliği reddediyor; seçim yoksa 0 gidip alan hatası döner.
      coverMediaAssetId: form.coverMediaAssetId ?? 0,
      targetType: form.targetType,
      fileMediaAssetId: form.targetType === "File" ? form.fileMediaAssetId : null,
      linkUrl: form.targetType === "Link" ? form.linkUrl.trim() || null : null,
      languageId: form.languageId === "" ? null : Number(form.languageId),
      isPublished: form.isPublished,
    };

    try {
      const response = await fetch(
        isNew ? "/api/backend/api/library/catalogs" : `/api/backend/api/library/catalogs/${editing}`,
        {
          method: isNew ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );

      if (!response.ok) {
        setError(await readProblem(response));
        return;
      }

      const outdated = response.headers.get("X-Outdated-Translations");
      if (outdated) {
        setError(`Kaydedildi. Başlık değiştiği için ${outdated} onaylı çeviri "eskimiş" oldu; Çeviriler ekranından güncelleyin.`);
      } else {
        setEditing(null);
      }

      startRefresh(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error ? `Kaydedilemedi: ${e.message}` : "Kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function act(url: string, method: string, body?: unknown) {
    setBusy(true);
    try {
      const response = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok) setError(await readProblem(response));
      else startRefresh(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Toolbar
        count={rows.length}
        published={rows.filter((r) => r.isPublished).length}
        onNew={() => {
          setEditing("new");
          setForm(EMPTY_CATALOG);
          setError(null);
        }}
        disabled={anyBusy || editing === "new"}
        noun="katalog"
      />

      {error && <ErrorBar>{error}</ErrorBar>}

      {editing === "new" && (
        <CatalogEditor
          form={form}
          setForm={setForm}
          languages={languages}
          busy={anyBusy}
          title="Yeni katalog"
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      )}

      {rows.length === 0 && editing !== "new" ? (
        <EmptyBox>
          Henüz katalog yok. Önce Medya ekranından kapak görselini ve PDF&apos;i yükleyin,
          sonra buradan kataloğu oluşturun.
        </EmptyBox>
      ) : (
        <ul className="divide-y divide-row-rule rounded border border-border-light bg-card">
          {rows.map((row, index) => (
            <li key={row.id}>
              {editing === row.id ? (
                <div className="p-4">
                  <CatalogEditor
                    form={form}
                    setForm={setForm}
                    languages={languages}
                    busy={anyBusy}
                    title={`#${row.id} düzenle`}
                    onSave={save}
                    onCancel={() => setEditing(null)}
                  />
                </div>
              ) : (
                <div className="flex flex-wrap items-start gap-3 p-4">
                  <OrderButtons
                    disabled={anyBusy}
                    isFirst={index === 0}
                    isLast={index === rows.length - 1}
                    onMove={(up) => act(`/api/backend/api/library/catalogs/${row.id}/move`, "POST", { up })}
                  />

                  {row.coverUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={assetUrl(row.coverUrl)} alt="" className="h-16 w-12 shrink-0 rounded border border-border-light object-cover" />
                  )}

                  <span className="min-w-0 flex-1 basis-[240px]">
                    <span className="block text-[13px] font-medium text-text-main">
                      {row.title ?? <span className="text-status-danger-fg">Başlık yok</span>}
                    </span>
                    <span className="mt-0.5 block text-[12px] text-text-muted">
                      {row.targetType === "File"
                        ? `PDF${row.fileSizeBytes !== null ? ` · ${formatBytes(row.fileSizeBytes)}` : ""}${row.fileOriginalName ? ` · ${row.fileOriginalName}` : ""}`
                        : row.linkUrl ?? "—"}
                    </span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {row.languageCode && <Chip tone="muted">{row.languageCode.toUpperCase()}</Chip>}
                      {!row.targetIsResolvable && <Chip tone="danger">Hedef eksik</Chip>}
                    </span>
                  </span>

                  <span className="ms-auto flex shrink-0 items-center gap-2">
                    <PublishChip published={row.isPublished} />
                    <LanguageChip approved={row.approvedLanguageCount} total={row.totalLanguageCount} />
                    <SmallButton onClick={() => openEdit(row)} disabled={anyBusy}>Düzenle</SmallButton>
                    <DeleteButton
                      confirming={confirmDelete === row.id}
                      onAsk={() => setConfirmDelete(row.id)}
                      onCancel={() => setConfirmDelete(null)}
                      onConfirm={() => {
                        setConfirmDelete(null);
                        act(`/api/backend/api/library/catalogs/${row.id}`, "DELETE");
                      }}
                      disabled={anyBusy}
                      title="Katalog kaydı silinir. Kapak ve PDF medya kitaplığında kalır."
                    />
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CatalogEditor({
  form,
  setForm,
  languages,
  busy,
  title,
  onSave,
  onCancel,
}: {
  form: CatalogForm;
  setForm: (f: CatalogForm) => void;
  languages: { id: number; code: string; name: string }[];
  busy: boolean;
  title: string;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <EditorShell title={title} busy={busy} onSave={onSave} onCancel={onCancel}>
      <Field id="cat-title" label="Başlık" hint="Türkçe kaynak metin; çeviriler Çeviriler ekranından.">
        <input id="cat-title" value={form.title} maxLength={250} disabled={busy}
          onChange={(e) => setForm({ ...form, title: e.target.value })} className={`h-input ${CONTROL}`} />
      </Field>

      <MediaPicker
        kind="Image"
        label="Kapak görseli"
        value={form.coverMediaAssetId}
        onChange={(id) => setForm({ ...form, coverMediaAssetId: id })}
        disabled={busy}
      />

      <fieldset>
        <legend className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
          Hedef
        </legend>
        <p className="mb-2 text-[11px] text-text-muted">
          Katalog ya yüklediğiniz bir PDF&apos;tir ya da başka bir sitedeki adrestir. İkisi birden olamaz.
        </p>
        <div className="flex gap-2">
          {(["File", "Link"] as const).map((type) => (
            <button
              key={type}
              type="button"
              disabled={busy}
              onClick={() => setForm({ ...form, targetType: type })}
              aria-pressed={form.targetType === type}
              className={`h-9 rounded border px-4 text-[13px] transition-colors duration-[120ms] disabled:opacity-50 ${
                form.targetType === type
                  ? "border-sage-deep bg-sage-deep font-semibold text-white"
                  : "border-border-light bg-card text-text-main hover:bg-surface-subtle"
              }`}
            >
              {type === "File" ? "PDF dosyası" : "Dış bağlantı"}
            </button>
          ))}
        </div>
      </fieldset>

      {form.targetType === "File" ? (
        <MediaPicker
          kind="Pdf"
          label="Katalog dosyası"
          value={form.fileMediaAssetId}
          onChange={(id) => setForm({ ...form, fileMediaAssetId: id })}
          disabled={busy}
        />
      ) : (
        <Field id="cat-link" label="Bağlantı" hint="http:// veya https:// ile başlamalı. Yeni sekmede açılır.">
          <input id="cat-link" value={form.linkUrl} maxLength={500} disabled={busy} dir="ltr"
            placeholder="https://"
            onChange={(e) => setForm({ ...form, linkUrl: e.target.value })} className={`h-input ${CONTROL}`} />
        </Field>
      )}

      <Field id="cat-lang" label="Dil" hint="Boş bırakılırsa her dildeki sitede görünür. Dile özel PDF için dil seçin.">
        <select id="cat-lang" value={form.languageId} disabled={busy}
          onChange={(e) => setForm({ ...form, languageId: e.target.value })} className={`h-input ${CONTROL}`}>
          <option value="">Tüm diller</option>
          {languages.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
      </Field>

      <Toggle id="cat-published" checked={form.isPublished} disabled={busy}
        onChange={(v) => setForm({ ...form, isPublished: v })}
        label="Yayında" hint="Kapalıyken sitede görünmez." />
    </EditorShell>
  );
}

/* ══════════════════════ Foto Galeri ══════════════════════ */

interface AlbumForm {
  title: string;
  metaDescription: string;
  coverMediaAssetId: number | null;
  showOnHome: boolean;
  isPublished: boolean;
}

const EMPTY_ALBUM: AlbumForm = {
  title: "",
  metaDescription: "",
  coverMediaAssetId: null,
  showOnHome: true,
  isPublished: false,
};

export function AlbumManager({
  rows,
  detail,
}: {
  rows: PhotoAlbumListItem[];
  /** Genişletilmiş albümün fotoğrafları; sunucu bileşeni `?albom=` ile getirir. */
  detail: PhotoAlbumDetail | null;
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<AlbumForm>(EMPTY_ALBUM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const anyBusy = busy || isRefreshing;

  async function act(url: string, method: string, body?: unknown) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok) setError(await readProblem(response));
      else startRefresh(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    setError(null);

    const isNew = editing === "new";
    const body: UpsertPhotoAlbumBody = {
      title: form.title.trim(),
      metaDescription: form.metaDescription.trim() || null,
      coverMediaAssetId: form.coverMediaAssetId,
      showOnHome: form.showOnHome,
      isPublished: form.isPublished,
    };

    try {
      const response = await fetch(
        isNew ? "/api/backend/api/library/albums" : `/api/backend/api/library/albums/${editing}`,
        { method: isNew ? "POST" : "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
      );

      if (!response.ok) {
        setError(await readProblem(response));
        return;
      }

      const outdated = response.headers.get("X-Outdated-Translations");
      if (outdated) {
        setError(`Kaydedildi. Başlık değiştiği için ${outdated} onaylı çeviri "eskimiş" oldu.`);
      } else {
        setEditing(null);
      }

      startRefresh(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error ? `Kaydedilemedi: ${e.message}` : "Kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Toolbar
        count={rows.length}
        published={rows.filter((r) => r.isPublished).length}
        onNew={() => {
          setEditing("new");
          setForm(EMPTY_ALBUM);
          setError(null);
        }}
        disabled={anyBusy || editing === "new"}
        noun="albüm"
      />

      {error && <ErrorBar>{error}</ErrorBar>}

      {editing === "new" && (
        <AlbumEditor form={form} setForm={setForm} busy={anyBusy} title="Yeni albüm" onSave={save} onCancel={() => setEditing(null)} />
      )}

      {rows.length === 0 && editing !== "new" ? (
        <EmptyBox>
          Henüz albüm yok. Albümü oluşturun, sonra medya kitaplığından fotoğraf ekleyin.
          Fotoğrafı olmayan albüm yayına alınamaz.
        </EmptyBox>
      ) : (
        <ul className="divide-y divide-row-rule rounded border border-border-light bg-card">
          {rows.map((row, index) => {
            const expanded = detail?.id === row.id;
            return (
              <li key={row.id}>
                {editing === row.id ? (
                  <div className="p-4">
                    <AlbumEditor form={form} setForm={setForm} busy={anyBusy} title={`#${row.id} düzenle`} onSave={save} onCancel={() => setEditing(null)} />
                  </div>
                ) : (
                  <div className="p-4">
                    <div className="flex flex-wrap items-start gap-3">
                      <OrderButtons
                        disabled={anyBusy}
                        isFirst={index === 0}
                        isLast={index === rows.length - 1}
                        onMove={(up) => act(`/api/backend/api/library/albums/${row.id}/move`, "POST", { up })}
                      />

                      {row.coverUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={assetUrl(row.coverUrl)} alt="" className="size-16 shrink-0 rounded border border-border-light object-cover" />
                      )}

                      <span className="min-w-0 flex-1 basis-[240px]">
                        <span className="block text-[13px] font-medium text-text-main">
                          {row.title ?? <span className="text-status-danger-fg">Başlık yok</span>}
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1 text-[12px] text-text-muted">
                          {row.photoCount} fotoğraf
                          {/* Kasa §6: boş albümler hemen fark edilmeli. */}
                          {row.photoCount === 0 && <Chip tone="danger">Boş albüm</Chip>}
                          {row.showOnHome && <Chip tone="muted">ana sayfada</Chip>}
                        </span>
                      </span>

                      <span className="ms-auto flex shrink-0 items-center gap-2">
                        <PublishChip published={row.isPublished} />
                        <LanguageChip approved={row.approvedLanguageCount} total={row.totalLanguageCount} />
                        <SmallButton
                          onClick={() => router.push(expanded ? "/admin/library?bolum=galeri" : `/admin/library?bolum=galeri&albom=${row.id}`)}
                          disabled={anyBusy}
                        >
                          {expanded ? "Fotoğrafları gizle" : "Fotoğraflar"}
                        </SmallButton>
                        <SmallButton
                          onClick={() => {
                            setEditing(row.id);
                            setForm({
                              title: row.title ?? "",
                              metaDescription: detail?.id === row.id ? detail.metaDescription ?? "" : "",
                              coverMediaAssetId: detail?.id === row.id ? detail.coverMediaAssetId : null,
                              showOnHome: row.showOnHome,
                              isPublished: row.isPublished,
                            });
                            setError(null);
                          }}
                          disabled={anyBusy}
                        >
                          Düzenle
                        </SmallButton>
                        <DeleteButton
                          confirming={confirmDelete === row.id}
                          onAsk={() => setConfirmDelete(row.id)}
                          onCancel={() => setConfirmDelete(null)}
                          onConfirm={() => {
                            setConfirmDelete(null);
                            act(`/api/backend/api/library/albums/${row.id}`, "DELETE");
                          }}
                          disabled={anyBusy}
                          title="Albüm ve fotoğraf bağları silinir. Görseller medya kitaplığında kalır."
                        />
                      </span>
                    </div>

                    {expanded && detail && (
                      <div className="mt-4 rounded border border-border-light bg-surface-subtle p-4">
                        <MediaPicker
                          kind="Image"
                          label="Fotoğraf ekle"
                          value={null}
                          onChange={() => {}}
                          multiple
                          onConfirmMultiple={(ids) =>
                            act(`/api/backend/api/library/albums/${row.id}/photos`, "POST", { mediaAssetIds: ids })
                          }
                          disabled={anyBusy}
                        />

                        {detail.photos.length === 0 ? (
                          <p className="mt-4 text-[12px] text-text-muted">
                            Bu albümde fotoğraf yok. Yayına almadan önce en az bir fotoğraf ekleyin.
                          </p>
                        ) : (
                          <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5">
                            {detail.photos.map((photo, i) => (
                              <li key={photo.id} className="overflow-hidden rounded border border-border-light bg-card">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={assetUrl(photo.url)} alt={photo.altText ?? ""} className="aspect-square w-full object-cover" />
                                <div className="flex items-center justify-between gap-1 p-1.5">
                                  <span className="flex gap-1">
                                    <TinyButton
                                      label="Yukarı"
                                      disabled={anyBusy || i === 0}
                                      onClick={() => act(`/api/backend/api/library/albums/${row.id}/photos/${photo.id}/move`, "POST", { up: true })}
                                    />
                                    <TinyButton
                                      label="Aşağı"
                                      disabled={anyBusy || i === detail.photos.length - 1}
                                      onClick={() => act(`/api/backend/api/library/albums/${row.id}/photos/${photo.id}/move`, "POST", { up: false })}
                                    />
                                  </span>
                                  <button
                                    type="button"
                                    disabled={anyBusy}
                                    onClick={() => act(`/api/backend/api/library/albums/${row.id}/photos/${photo.id}`, "DELETE")}
                                    title="Fotoğrafı albümden çıkar (görsel kitaplıkta kalır)"
                                    className="text-[11px] text-text-muted hover:text-status-danger-fg disabled:opacity-50"
                                  >
                                    Çıkar
                                  </button>
                                </div>
                                {!photo.altText && (
                                  <p className="px-1.5 pb-1.5 text-[10px] text-status-warning-fg">
                                    Alt metin yok
                                  </p>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}

                        <p className="mt-3 text-[11px] text-text-muted">
                          Alt metinler Medya ekranından, görselin kendi kaydında dil dil girilir.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function AlbumEditor({
  form,
  setForm,
  busy,
  title,
  onSave,
  onCancel,
}: {
  form: AlbumForm;
  setForm: (f: AlbumForm) => void;
  busy: boolean;
  title: string;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <EditorShell title={title} busy={busy} onSave={onSave} onCancel={onCancel}>
      <Field id="alb-title" label="Başlık">
        <input id="alb-title" value={form.title} maxLength={200} disabled={busy}
          onChange={(e) => setForm({ ...form, title: e.target.value })} className={`h-input ${CONTROL}`} />
      </Field>

      <Field id="alb-meta" label="Meta açıklama" hint="Arama sonucunda görünür. Boş bırakılabilir.">
        <textarea id="alb-meta" value={form.metaDescription} maxLength={300} rows={2} disabled={busy}
          onChange={(e) => setForm({ ...form, metaDescription: e.target.value })} className={`resize-y py-2.5 leading-6 ${CONTROL}`} />
      </Field>

      <MediaPicker
        kind="Image"
        label="Kapak görseli"
        value={form.coverMediaAssetId}
        onChange={(id) => setForm({ ...form, coverMediaAssetId: id })}
        disabled={busy}
      />
      <p className="-mt-2 text-[11px] text-text-muted">
        Boş bırakırsanız albümün ilk fotoğrafı kapak olur.
      </p>

      <div className="flex flex-wrap gap-5 border-t border-border-light pt-4">
        <Toggle id="alb-home" checked={form.showOnHome} disabled={busy}
          onChange={(v) => setForm({ ...form, showOnHome: v })} label="Ana sayfada göster" />
        <Toggle id="alb-published" checked={form.isPublished} disabled={busy}
          onChange={(v) => setForm({ ...form, isPublished: v })}
          label="Yayında" hint="Fotoğrafı olmayan albüm yayına alınamaz." />
      </div>
    </EditorShell>
  );
}

/* ══════════════════════ Ortak parçalar ══════════════════════ */

function Toolbar({
  count,
  published,
  onNew,
  disabled,
  noun,
}: {
  count: number;
  published: number;
  onNew: () => void;
  disabled: boolean;
  noun: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-[12px] text-text-muted">
        {count === 0 ? `Henüz ${noun} yok.` : `${count} ${noun} · ${published} yayında`}
      </p>
      <button
        type="button"
        onClick={onNew}
        disabled={disabled}
        className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
      >
        Yeni ekle
      </button>
    </div>
  );
}

function EditorShell({
  title,
  busy,
  onSave,
  onCancel,
  children,
}: {
  title: string;
  busy: boolean;
  onSave: () => void;
  onCancel: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded border border-sage-deep bg-surface-subtle p-4">
      <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-text-muted">{title}</p>
      <div className="space-y-4">{children}</div>
      <div className="mt-4 flex items-center justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={busy}
          className="h-9 rounded border border-border-light px-3 text-[13px] text-text-muted hover:text-text-main disabled:opacity-50">
          Vazgeç
        </button>
        <button type="button" onClick={onSave} disabled={busy}
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </div>
    </div>
  );
}

function OrderButtons({
  disabled,
  isFirst,
  isLast,
  onMove,
}: {
  disabled: boolean;
  isFirst: boolean;
  isLast: boolean;
  onMove: (up: boolean) => void;
}) {
  return (
    <span className="flex shrink-0 flex-col gap-1">
      <TinyArrow label="Yukarı taşı" disabled={disabled || isFirst} onClick={() => onMove(true)} up />
      <TinyArrow label="Aşağı taşı" disabled={disabled || isLast} onClick={() => onMove(false)} />
    </span>
  );
}

function TinyArrow({ label, disabled, onClick, up = false }: { label: string; disabled: boolean; onClick: () => void; up?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="flex size-6 items-center justify-center rounded border border-border-light text-text-muted hover:bg-surface-subtle hover:text-text-main disabled:cursor-not-allowed disabled:opacity-30"
    >
      <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={up ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} />
      </svg>
    </button>
  );
}

function TinyButton({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      className="rounded border border-border-light px-1.5 text-[10px] text-text-muted hover:text-text-main disabled:opacity-30"
    >
      {label === "Yukarı" ? "↑" : "↓"}
      <span className="sr-only">{label}</span>
    </button>
  );
}

function SmallButton({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="h-8 rounded border border-border-light px-3 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function DeleteButton({
  confirming,
  onAsk,
  onCancel,
  onConfirm,
  disabled,
  title,
}: {
  confirming: boolean;
  onAsk: () => void;
  onCancel: () => void;
  onConfirm: () => void;
  disabled: boolean;
  title: string;
}) {
  if (confirming) {
    return (
      <>
        <button type="button" onClick={onConfirm}
          className="h-8 rounded border border-status-danger-fg px-3 text-[12px] font-semibold text-status-danger-fg hover:bg-status-danger-bg">
          Evet, sil
        </button>
        <button type="button" onClick={onCancel}
          className="h-8 rounded border border-border-light px-3 text-[12px] text-text-muted hover:text-text-main">
          Vazgeç
        </button>
      </>
    );
  }

  return (
    <button type="button" onClick={onAsk} disabled={disabled} title={title}
      className="h-8 rounded border border-border-light px-3 text-[12px] text-text-muted hover:text-status-danger-fg disabled:opacity-50">
      Sil
    </button>
  );
}

function PublishChip({ published }: { published: boolean }) {
  return <Chip tone={published ? "ok" : "muted"}>{published ? "Yayında" : "Taslak"}</Chip>;
}

function LanguageChip({ approved, total }: { approved: number; total: number }) {
  const complete = total > 0 && approved >= total;
  return (
    <Chip tone={complete ? "ok" : "warning"}>
      {approved}/{total} dil
    </Chip>
  );
}

function Chip({ tone, children }: { tone: "ok" | "muted" | "warning" | "danger"; children: React.ReactNode }) {
  const style = {
    ok: { fg: "#3D5535", bg: "#E3EBDB" },
    muted: { fg: "#5A6250", bg: "#EEF0EA" },
    warning: { fg: "#6B5510", bg: "#F6EDCF" },
    danger: { fg: "#7A3521", bg: "#F5E3DC" },
  }[tone];

  return (
    <span
      className="inline-flex h-[22px] w-fit items-center rounded-badge px-2 text-[11px] font-semibold tabular-nums"
      style={{ color: style.fg, backgroundColor: style.bg }}
    >
      {children}
    </span>
  );
}

function ErrorBar({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded border border-status-warning-fg/40 bg-status-warning-bg px-4 py-3 text-[13px] leading-6 text-status-warning-fg">
      {children}
    </p>
  );
}

function EmptyBox({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded border border-border-light bg-surface-subtle px-4 py-8 text-center text-[13px] leading-6 text-text-muted">
      {children}
    </p>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-text-muted">{hint}</p>}
    </div>
  );
}

function Toggle({
  id,
  checked,
  onChange,
  disabled,
  label,
  hint,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled: boolean;
  label: string;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="flex items-center gap-2.5 text-[13px] text-text-main">
        <input id={id} type="checkbox" checked={checked} disabled={disabled}
          onChange={(e) => onChange(e.target.checked)} className="size-4 accent-sage-deep" />
        {label}
      </label>
      {hint && <p className="mt-1 ps-6 text-[11px] text-text-muted">{hint}</p>}
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1).replace(".", ",")} MB`;
}
