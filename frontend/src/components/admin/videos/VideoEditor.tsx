"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  LanguageDto,
  UpsertVideoBody,
  VideoDetail,
  VideoLinkPreview,
  VideoListItem,
} from "@/lib/api-types";
import { MediaPicker } from "../library/MediaPicker";
import { readProblem } from "../rfq/readProblem";

/**
 * Video yönetimi — kasa: Videolar §6.
 *
 * ── BAĞLANTI YAPIŞTIRILIR, HTML DEĞİL ────────────────────────────────────
 * Kasa §4.2, bu modülün en kritik maddesi. Formda `iframe` kutusu YOK; tek
 * alan bağlantı. Sunucu ayrıştırıp sağlayıcı + kimlik saklıyor.
 *
 * ── ANLIK ÖNİZLEME ───────────────────────────────────────────────────────
 * Kasa §6: "Bağlantı yapıştırıldığı anda önizleme görünmeli; içerikçi yanlış
 * videoyu eklediğini KAYDETMEDEN anlasın." Önizleme sunucudan geliyor (aynı
 * ayrıştırıcı), yani formdaki doğrulama ile kaydetmedeki doğrulama AYNI —
 * istemcide ikinci bir ayrıştırıcı yazsaydık ikisi zamanla ayrışırdı.
 *
 * ── İZLENME SAYISI SALT OKUNUR ───────────────────────────────────────────
 * Kasa §5: "goruntulenme değerini elle değiştirmek: HİÇ KİMSE." Gösterilir,
 * düzenlenemez; istek nesnesinde böyle bir alan bile yok.
 */
export function VideoEditor({
  videos,
  languages,
}: {
  videos: VideoListItem[];
  languages: LanguageDto[];
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [editing, setEditing] = useState<VideoDetail | null>(null);
  const [isAdding, setIsAdding] = useState(false);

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
    const response = await call(`/api/backend/api/videos/${id}`, { method: "GET" });
    if (!response) return;

    setIsAdding(false);
    setEditing((await response.json()) as VideoDetail);
  }

  async function move(id: number, direction: "up" | "down") {
    const ok = await call(`/api/backend/api/videos/${id}/move?direction=${direction}`, {
      method: "POST",
    });
    if (ok) startRefresh(() => router.refresh());
  }

  async function remove(video: VideoListItem) {
    if (!window.confirm(`"${video.title ?? video.slug}" silinecek. Emin misiniz?`)) return;

    const ok = await call(`/api/backend/api/videos/${video.id}`, { method: "DELETE" });
    if (ok) {
      setEditing(null);
      startRefresh(() => router.refresh());
    }
  }

  async function save(body: UpsertVideoBody, id: number | null) {
    const ok = await call(id ? `/api/backend/api/videos/${id}` : "/api/backend/api/videos", {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!ok) return;

    setEditing(null);
    setIsAdding(false);
    setMessage({ tone: "ok", text: "Kaydedildi" });
    startRefresh(() => router.refresh());
  }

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
            setIsAdding(true);
          }}
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Yeni video
        </button>
      </div>

      {videos.length === 0 ? (
        <p className="rounded border border-border-light bg-card px-6 py-12 text-center text-[13px] text-text-muted">
          Henüz video eklenmedi. YouTube veya Vimeo bağlantısı yapıştırarak başlayın.
        </p>
      ) : (
        <ul className="divide-y divide-row-rule rounded border border-border-light bg-card">
          {videos.map((video) => (
            <li key={video.id} className="flex flex-wrap items-center gap-3 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={video.thumbnailUrl}
                alt=""
                loading="lazy"
                className="h-14 w-24 shrink-0 rounded border border-border-light object-cover"
              />

              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-medium text-text-main">
                    {video.title ?? <span className="text-status-danger-fg">Başlıksız</span>}
                  </span>

                  {!video.isPublished && (
                    <Badge tone="muted">taslak</Badge>
                  )}
                  {video.showOnHome && <Badge tone="muted">ana sayfada</Badge>}
                  {video.thumbnailIsDerived && <Badge tone="muted">otomatik küçük resim</Badge>}
                  {video.filledLanguageCount < video.languageCount && (
                    <Badge tone="warning">
                      {video.languageCount - video.filledLanguageCount} dil eksik
                    </Badge>
                  )}
                </span>

                <span className="mt-0.5 block text-[11px] text-text-muted">
                  {video.provider} · <span className="font-mono">/{video.slug}</span> ·{" "}
                  {/* Kasa §5: salt okunur. */}
                  {video.viewCount} izlenme
                  {video.lastCheckedAt && ` · son kontrol ${formatDate(video.lastCheckedAt)}`}
                </span>
              </span>

              <span className="flex shrink-0 items-center gap-1">
                <a
                  href={video.watchUrl}
                  target="_blank"
                  rel="noreferrer"
                  title="Videoyu platformda aç"
                  className="h-8 rounded border border-border-light px-2.5 text-[12px] leading-[30px] text-text-main hover:bg-surface-subtle"
                >
                  Kontrol et
                </a>
                <IconButton label="Yukarı" disabled={anyBusy} onClick={() => move(video.id, "up")}>
                  ↑
                </IconButton>
                <IconButton label="Aşağı" disabled={anyBusy} onClick={() => move(video.id, "down")}>
                  ↓
                </IconButton>
                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => openEditor(video.id)}
                  className="h-8 rounded border border-border-light px-2.5 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
                >
                  Düzenle
                </button>
                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => remove(video)}
                  className="h-8 rounded border border-status-danger-fg/40 px-2.5 text-[12px] text-status-danger-fg hover:bg-status-danger-bg disabled:opacity-50"
                >
                  Sil
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {(editing || isAdding) && (
        <VideoForm
          video={editing}
          languages={languages}
          busy={anyBusy}
          onCancel={() => {
            setEditing(null);
            setIsAdding(false);
          }}
          onSave={save}
        />
      )}
    </div>
  );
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

function VideoForm({
  video,
  languages,
  busy,
  onCancel,
  onSave,
}: {
  video: VideoDetail | null;
  languages: LanguageDto[];
  busy: boolean;
  onCancel: () => void;
  onSave: (body: UpsertVideoBody, id: number | null) => void;
}) {
  const [link, setLink] = useState(video?.watchUrl ?? "");
  const [preview, setPreview] = useState<VideoLinkPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const [slug, setSlug] = useState(video?.slug ?? "");
  const [thumbnailId, setThumbnailId] = useState<number | null>(
    video?.thumbnailMediaAssetId ?? null,
  );
  const [showOnHome, setShowOnHome] = useState(video?.showOnHome ?? false);
  const [isPublished, setIsPublished] = useState(video?.isPublished ?? false);
  const [markChecked, setMarkChecked] = useState(false);

  const [texts, setTexts] = useState(() =>
    languages.map((l) => {
      const existing = video?.texts.find((t) => t.languageId === l.id);
      return {
        languageId: l.id,
        languageName: l.nativeName,
        isRtl: l.isRtl,
        title: existing?.title ?? "",
        summary: existing?.summary ?? "",
        metaDescription: existing?.metaDescription ?? "",
      };
    }),
  );

  const inputClass =
    "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle";
  const labelClass =
    "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

  /** Kasa §6: bağlantı girilir girilmez önizleme. Sunucu ayrıştırır. */
  async function checkLink(value: string) {
    setPreview(null);
    setPreviewError(null);

    if (value.trim().length === 0) return;

    setChecking(true);

    try {
      const response = await fetch(
        `/api/backend/api/videos/preview?link=${encodeURIComponent(value.trim())}`,
      );

      if (!response.ok) {
        setPreviewError(await readProblem(response));
        return;
      }

      setPreview((await response.json()) as VideoLinkPreview);
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : "Bağlantı denetlenemedi.");
    } finally {
      setChecking(false);
    }
  }

  const hasTitle = texts.some((t) => t.title.trim().length > 0);

  // Vimeo'da küçük resim türetilemiyor; yayına almak için görsel şart (§4.3).
  const needsThumbnail =
    isPublished && (preview?.requiresOwnThumbnail ?? false) && thumbnailId === null;

  const duplicate = preview?.existingVideoId != null && preview.existingVideoId !== video?.id;

  function submit() {
    onSave(
      {
        link: link.trim(),
        slug: slug.trim() || null,
        thumbnailMediaAssetId: thumbnailId,
        showOnHome,
        isPublished,
        markChecked,
        texts: texts.map((t) => ({
          languageId: t.languageId,
          title: t.title.trim() || null,
          summary: t.summary.trim() || null,
          metaDescription: t.metaDescription.trim() || null,
        })),
      },
      video?.id ?? null,
    );
  }

  return (
    <section className="rounded border border-sage-deep/40 bg-card p-5">
      <h3 className="text-[14px] font-semibold text-text-main">
        {video ? "Videoyu düzenle" : "Yeni video"}
      </h3>

      {/* ── Bağlantı ── */}
      <div className="mt-4">
        <label htmlFor="video-link" className={labelClass}>
          Video bağlantısı
        </label>
        <input
          id="video-link"
          type="url"
          maxLength={500}
          value={link}
          disabled={busy}
          placeholder="https://www.youtube.com/watch?v=…"
          onChange={(e) => setLink(e.target.value)}
          onBlur={(e) => checkLink(e.target.value)}
          className={inputClass}
        />
        <p className="mt-1 text-[11px] leading-5 text-text-muted">
          Adres çubuğundaki bağlantıyı yapıştırın.{" "}
          <span className="font-medium text-text-main">Gömme kodu (iframe) kabul edilmez</span> —
          oynatıcıyı uygulama kendisi kurar, böylece gizlilik ayarları tek yerden yönetilir.
          Yalnızca YouTube ve Vimeo.
        </p>

        {checking && <p className="mt-2 text-[12px] text-text-muted">Bağlantı denetleniyor…</p>}

        {previewError && (
          <p
            role="alert"
            className="mt-2 rounded border border-status-danger-fg/30 bg-status-danger-bg px-3 py-2 text-[12px] leading-5 text-status-danger-fg"
          >
            {previewError}
          </p>
        )}

        {preview && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded border border-border-light bg-surface-subtle p-3">
            {preview.derivedThumbnailUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={preview.derivedThumbnailUrl}
                alt=""
                className="h-16 w-28 rounded border border-border-light object-cover"
              />
            )}
            <span className="min-w-0 text-[12px] leading-5 text-text-muted">
              <span className="block font-medium text-text-main">
                {preview.provider} · <span className="font-mono">{preview.videoKey}</span>
              </span>
              <a
                href={preview.watchUrl}
                target="_blank"
                rel="noreferrer"
                className="text-sage-deep underline underline-offset-2"
              >
                Videoyu açıp doğru olduğunu kontrol edin
              </a>
              {preview.requiresOwnThumbnail && (
                <span className="mt-1 block text-status-warning-fg">
                  Vimeo&apos;da küçük resim otomatik alınamıyor; yayına almak için aşağıdan bir
                  görsel seçin.
                </span>
              )}
              {duplicate && (
                <span className="mt-1 block text-status-danger-fg">
                  Bu video zaten kayıtlı.
                </span>
              )}
            </span>
          </div>
        )}
      </div>

      {/* ── Metinler ── */}
      <div className="mt-5 space-y-4">
        {texts.map((text, index) => (
          <div key={text.languageId} className="rounded border border-border-light bg-surface-subtle p-3">
            <p className="mb-2 text-[12px] font-semibold text-text-main">{text.languageName}</p>

            <input
              type="text"
              maxLength={200}
              aria-label={`${text.languageName} başlık`}
              placeholder="Başlık"
              value={text.title}
              disabled={busy}
              dir={text.isRtl ? "rtl" : "ltr"}
              onChange={(e) =>
                setTexts(texts.map((t, i) => (i === index ? { ...t, title: e.target.value } : t)))
              }
              className={inputClass}
            />

            <textarea
              rows={2}
              maxLength={1000}
              aria-label={`${text.languageName} açıklama`}
              placeholder="Kısa açıklama (isteğe bağlı)"
              value={text.summary}
              disabled={busy}
              dir={text.isRtl ? "rtl" : "ltr"}
              onChange={(e) =>
                setTexts(texts.map((t, i) => (i === index ? { ...t, summary: e.target.value } : t)))
              }
              className="mt-2 w-full resize-y rounded border border-border-light bg-card px-3 py-2 text-[13px] leading-6 text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle"
            />
          </div>
        ))}
      </div>

      {/* ── Küçük resim ve ayarlar ── */}
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <MediaPicker
            kind="Image"
            label="Küçük resim (isteğe bağlı)"
            value={thumbnailId}
            disabled={busy}
            onChange={setThumbnailId}
          />
          <p className="mt-1 text-[11px] leading-5 text-text-muted">
            Boş bırakılırsa YouTube&apos;dan otomatik alınır. Platformun seçtiği kare çoğu zaman
            kötü olur; kendi görselinizi yüklemek önerilir.
          </p>
        </div>

        <div>
          <label htmlFor="video-slug" className={labelClass}>
            Adres
          </label>
          <span className="flex items-center gap-1">
            <span className="text-[13px] text-text-muted">/video/</span>
            <input
              id="video-slug"
              type="text"
              maxLength={120}
              value={slug}
              disabled={busy || video !== null}
              placeholder="hasat-2026"
              onChange={(e) => setSlug(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </span>
          <p className="mt-1 text-[11px] leading-5 text-text-muted">
            {video
              ? "Adres DEĞİŞMEZ: değiştirmek paylaşılmış bağlantıları kırardı ve videoda yönlendirme altyapısı yok."
              : "Boş bırakılırsa başlıktan türetilir."}
          </p>

          <div className="mt-4 space-y-2">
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
                checked={showOnHome}
                disabled={busy}
                onChange={(e) => setShowOnHome(e.target.checked)}
                className="size-4 accent-sage-deep"
              />
              Ana sayfada göster
            </label>

            {video && (
              <label className="flex items-start gap-2 text-[13px] text-text-main">
                <input
                  type="checkbox"
                  checked={markChecked}
                  disabled={busy}
                  onChange={(e) => setMarkChecked(e.target.checked)}
                  className="mt-0.5 size-4 accent-sage-deep"
                />
                <span>
                  Kontrol ettim
                  <span className="mt-0.5 block text-[11px] text-text-muted">
                    Video platformda hâlâ yayında mı? İşaretlerseniz kontrol tarihi bugüne
                    çekilir — platformdan kaldırılmış videolar böyle yakalanır.
                  </span>
                </span>
              </label>
            )}

            {video && (
              <p className="text-[11px] text-text-muted">
                İzlenme: <span className="font-medium text-text-main">{video.viewCount}</span> —
                bu sayı elle değiştirilemez, yalnızca oynatmayla artar.
              </p>
            )}
          </div>
        </div>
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
          disabled={busy || !hasTitle || link.trim().length === 0 || needsThumbnail || duplicate}
          title={
            needsThumbnail
              ? "Vimeo videosunu yayına almak için küçük resim gerekiyor."
              : duplicate
                ? "Bu video zaten kayıtlı."
                : hasTitle
                  ? undefined
                  : "En az bir dilde başlık girilmelidir."
          }
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Kaydet
        </button>
      </div>
    </section>
  );
}

/** Ayrıştırılamayan damga OLDUĞU GİBİ döner; tarih uydurulmaz. */
function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;

  const [, y, mo, d] = match;
  return `${d}.${mo}.${y}`;
}
