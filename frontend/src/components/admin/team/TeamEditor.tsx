"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  SOCIAL_PLATFORMS,
  type LanguageDto,
  type SocialPlatform,
  type TeamDeleteResult,
  type TeamMemberDetail,
  type TeamMemberListItem,
  type UpsertTeamMemberBody,
} from "@/lib/api-types";
import { MediaPicker } from "../library/MediaPicker";
import { readProblem } from "../rfq/readProblem";

/**
 * Ekip yönetimi — kasa: Ekipler §6.
 *
 * ── SOSYAL BAĞLANTILAR AYRI EKRANDA DEĞİL ────────────────────────────────
 * Kasa §6, §15 "Düzelt": kaynak projede kişiyi kaydettikten sonra ayrı bir
 * ekrana gidip bağlantı ekleniyordu. Burada aynı formun içinde, aynı
 * kaydetmede gidiyor — platform başına tek satır, listede olmayan platform
 * kaydedildiğinde siliniyor.
 *
 * ── E-POSTA/TELEFON: PANELDE VAR, SİTEDE YOK ─────────────────────────────
 * Kasa §4.3 üç seçenek sunuyordu; "hiç yayınlama" seçildi. Alanlar burada iç
 * rehber olarak duruyor ve bunu operatöre AÇIKÇA yazıyoruz — aksi hâlde
 * doldurduğu bilginin sitede çıktığını sanır.
 *
 * ── SÜRÜKLE-BIRAK YERİNE DÜĞME ───────────────────────────────────────────
 * Menüler, videolar ve kategorilerle aynı gerekçe: düğmeler klavyeyle
 * çalışır. Eksik §12 raporunda.
 */
export function TeamEditor({
  members,
  languages,
}: {
  members: TeamMemberListItem[];
  languages: LanguageDto[];
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [editing, setEditing] = useState<TeamMemberDetail | null>(null);
  const [adding, setAdding] = useState(false);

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
    const response = await call(`/api/backend/api/team/${id}`, { method: "GET" });
    if (!response) return;

    setAdding(false);
    setEditing((await response.json()) as TeamMemberDetail);
  }

  async function move(id: number, direction: string) {
    const ok = await call(`/api/backend/api/team/${id}/move?direction=${direction}`, {
      method: "POST",
    });
    if (ok) startRefresh(() => router.refresh());
  }

  async function remove(member: TeamMemberListItem) {
    /*
     * Kasa §5 silme talebinde tam silmeyi, §15 "Atla" ise ayrılan çalışan için
     * yayından kaldırmayı istiyor. İkisi çelişmiyor ama operatörün hangisinde
     * olduğunu bilmesi gerekiyor — onay metni bunu soruyor.
     */
    const confirmed = window.confirm(
      `"${member.fullName}" KALICI olarak silinecek; pozisyon ve tanıtım çevirileri de gidecek.\n\n`
        + "Kişi sadece işten ayrıldıysa silmek yerine \"Yayında\" kutusunu kapatın: "
        + "kayıt panelde kalır, sitede görünmez.",
    );
    if (!confirmed) return;

    const response = await call(`/api/backend/api/team/${member.id}`, { method: "DELETE" });
    if (!response) return;

    /*
     * Portreye ne olduğunu UCUN KENDİSİ söylüyor; "sildim" cümlesini burada
     * tahmin etmiyoruz. Aynı görsel başka bir kayıtta kullanılıyorsa dosya
     * yerinde kalır ve operatör bunu bilmeli.
     */
    const result = (await response.json()) as TeamDeleteResult;

    setEditing(null);
    setMessage({
      tone: "ok",
      text: !result.hadPhoto
        ? "Silindi."
        : result.photoDeleted
          ? "Silindi; portre dosyası da medya kitaplığından kaldırıldı."
          : "Silindi. Portre dosyası medya kitaplığında KALDI — aynı görsel başka bir "
            + "kayıtta kullanılıyor.",
    });
    startRefresh(() => router.refresh());
  }

  async function save(body: UpsertTeamMemberBody, id: number | null) {
    const ok = await call(id ? `/api/backend/api/team/${id}` : "/api/backend/api/team", {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!ok) return;

    setEditing(null);
    setAdding(false);
    setMessage({ tone: "ok", text: "Kaydedildi" });
    startRefresh(() => router.refresh());
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          role={message?.tone === "error" ? "alert" : "status"}
          className={`flex items-start gap-2 text-[12px] ${
            message?.tone === "error"
              ? "text-status-danger-fg"
              : message
                ? "text-status-success-fg"
                : "text-text-muted"
          }`}
        >
          {message && <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-current" />}
          {message?.text ?? (isRefreshing ? "Yenileniyor…" : " ")}
        </p>

        <button
          type="button"
          disabled={anyBusy}
          onClick={() => {
            setEditing(null);
            setAdding(true);
          }}
          className="h-9 shrink-0 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Yeni kişi
        </button>
      </div>

      {members.length === 0 ? (
        <p className="rounded border border-border-light bg-card px-6 py-12 text-center text-[13px] text-text-muted">
          Henüz ekip üyesi yok.
        </p>
      ) : (
        <ul className="divide-y divide-row-rule rounded border border-border-light bg-card">
          {members.map((member, index) => (
            <li key={member.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              {/*
                Kasa §4.5: fotoğrafı olmayan kişi listeden DÜŞMEZ; yerine
                baş harfleri çizilir. Panelde de aynı yer tutucu var ki
                operatör sitede ne göründüğünü bilsin.
              */}
              {member.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={member.photoUrl}
                  alt=""
                  className="size-10 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span
                  aria-hidden
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-[12px] font-semibold text-text-muted"
                >
                  {initials(member.fullName)}
                </span>
              )}

              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-medium text-text-main">{member.fullName}</span>

                  {!member.isActive && <Badge tone="muted">pasif</Badge>}
                  {!member.photoUrl && <Badge tone="muted">fotoğrafsız</Badge>}

                  {member.jobTitle === null && (
                    <Badge tone="warning">pozisyon yok — sitede görünmüyor</Badge>
                  )}

                  {member.filledLanguageCount < member.languageCount && (
                    <Badge tone="warning">
                      {member.languageCount - member.filledLanguageCount} dil eksik
                    </Badge>
                  )}
                </span>

                <span className="mt-0.5 block text-[11px] text-text-muted">
                  {member.jobTitle ?? "—"}
                  {" · "}
                  {member.socialLinkCount} sosyal bağlantı
                </span>
              </span>

              <span className="flex shrink-0 items-center gap-1">
                <IconButton
                  label="Yukarı"
                  disabled={anyBusy || index === 0}
                  onClick={() => move(member.id, "up")}
                >
                  ↑
                </IconButton>
                <IconButton
                  label="Aşağı"
                  disabled={anyBusy || index === members.length - 1}
                  onClick={() => move(member.id, "down")}
                >
                  ↓
                </IconButton>

                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => openEditor(member.id)}
                  className="h-8 rounded border border-border-light px-2.5 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
                >
                  Düzenle
                </button>

                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => remove(member)}
                  className="h-8 rounded border border-status-danger-fg/40 px-2.5 text-[12px] text-status-danger-fg hover:bg-status-danger-bg disabled:opacity-50"
                >
                  Sil
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {(editing || adding) && (
        <TeamMemberForm
          key={editing?.id ?? "new"}
          member={editing}
          languages={languages}
          busy={anyBusy}
          onCancel={() => {
            setEditing(null);
            setAdding(false);
          }}
          onSave={save}
        />
      )}
    </div>
  );
}

function initials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase("tr-TR") ?? "")
    .join("");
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

const inputClass =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle";
const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

function TeamMemberForm({
  member,
  languages,
  busy,
  onCancel,
  onSave,
}: {
  member: TeamMemberDetail | null;
  languages: LanguageDto[];
  busy: boolean;
  onCancel: () => void;
  onSave: (body: UpsertTeamMemberBody, id: number | null) => void;
}) {
  const [fullName, setFullName] = useState(member?.fullName ?? "");
  const [photoId, setPhotoId] = useState<number | null>(member?.photoMediaAssetId ?? null);
  const [email, setEmail] = useState(member?.email ?? "");
  const [phone, setPhone] = useState(member?.phoneNumber ?? "");
  const [isActive, setIsActive] = useState(member?.isActive ?? true);

  const [texts, setTexts] = useState(() =>
    languages.map((l) => {
      const existing = member?.texts.find((t) => t.languageId === l.id);
      return {
        languageId: l.id,
        languageName: l.nativeName,
        isRtl: l.isRtl,
        jobTitle: existing?.jobTitle ?? "",
        biography: existing?.biography ?? "",
      };
    }),
  );

  /*
   * Her platform için TEK satır tutuluyor. Kasa §3 "aynı kişiye aynı platform
   * iki kez eklenemez" diyor; formda o durumun oluşabileceği bir yol
   * bırakmamak, kaydettikten sonra hata göstermekten iyi.
   */
  const [links, setLinks] = useState(() =>
    SOCIAL_PLATFORMS.map((platform) => ({
      platform,
      url: member?.socialLinks.find((l) => l.platform === platform)?.url ?? "",
    })),
  );

  const hasJobTitle = texts.some((t) => t.jobTitle.trim().length > 0);
  const canSave = fullName.trim().length > 0 && hasJobTitle;

  return (
    <section className="rounded border border-sage-deep/40 bg-card p-5">
      <h3 className="text-[14px] font-semibold text-text-main">
        {member ? "Kişiyi düzenle" : "Yeni kişi"}
      </h3>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="team-fullname" className={labelClass}>
            Ad soyad
          </label>
          <input
            id="team-fullname"
            type="text"
            maxLength={150}
            value={fullName}
            disabled={busy}
            onChange={(e) => setFullName(e.target.value)}
            className={inputClass}
          />
          <p className="mt-1 text-[11px] text-text-muted">
            Dilden bağımsızdır: isim dört dilde de aynı yazılır, çeviriye girmez.
          </p>
        </div>

        <div>
          <MediaPicker
            kind="Image"
            label="Portre (isteğe bağlı)"
            value={photoId}
            disabled={busy}
            onChange={setPhotoId}
          />
          <p className="mt-1 text-[11px] text-text-muted">
            Kartlarda <span className="font-medium text-text-main">kare kırpılır</span>;
            yüz ortada olsun. Fotoğraf yoksa kişi listeden düşmez, baş harfleri çizilir.
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {texts.map((text, index) => (
          <div key={text.languageId} className="rounded border border-border-light p-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
              {text.languageName}
            </p>

            <div className="mt-2 grid grid-cols-1 gap-3">
              <div>
                <label className={labelClass} htmlFor={`team-title-${text.languageId}`}>
                  Pozisyon
                </label>
                <input
                  id={`team-title-${text.languageId}`}
                  type="text"
                  maxLength={200}
                  value={text.jobTitle}
                  disabled={busy}
                  dir={text.isRtl ? "rtl" : "ltr"}
                  onChange={(e) =>
                    setTexts(
                      texts.map((t, i) => (i === index ? { ...t, jobTitle: e.target.value } : t)),
                    )
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor={`team-bio-${text.languageId}`}>
                  Tanıtım (isteğe bağlı)
                </label>
                <textarea
                  id={`team-bio-${text.languageId}`}
                  rows={2}
                  maxLength={1000}
                  value={text.biography}
                  disabled={busy}
                  dir={text.isRtl ? "rtl" : "ltr"}
                  onChange={(e) =>
                    setTexts(
                      texts.map((t, i) => (i === index ? { ...t, biography: e.target.value } : t)),
                    )
                  }
                  className="w-full rounded border border-border-light bg-card px-3 py-2 text-[13px] leading-6 text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle"
                />
              </div>
            </div>
          </div>
        ))}

        <p className="text-[11px] leading-5 text-text-muted">
          Pozisyonu girilmeyen dilde kişi <span className="font-medium text-text-main">o
          dilin sayfasında görünmez</span> — adın altında boş bir satır bırakmak yerine kart
          hiç çizilmiyor.
        </p>
      </div>

      {/* Kasa §6: sosyal bağlantılar BURADA, ayrı ekranda değil. */}
      <div className="mt-5">
        <p className={labelClass}>Sosyal bağlantılar (isteğe bağlı)</p>

        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {links.map((link, index) => (
            <div key={link.platform} className="flex items-center gap-2">
              <label
                htmlFor={`team-link-${link.platform}`}
                className="w-[76px] shrink-0 text-[12px] text-text-muted"
              >
                {link.platform}
              </label>
              <input
                id={`team-link-${link.platform}`}
                type="url"
                inputMode="url"
                maxLength={500}
                value={link.url}
                disabled={busy}
                placeholder="https://…"
                onChange={(e) =>
                  setLinks(links.map((l, i) => (i === index ? { ...l, url: e.target.value } : l)))
                }
                className={`${inputClass} font-mono text-[12px]`}
              />
            </div>
          ))}
        </div>

        <p className="mt-2 text-[11px] text-text-muted">
          Boş bırakılan platform kaydedilmez; dolu olan bir adresi silerseniz bağlantı da
          kalkar. Adres <span className="font-mono">https://</span> ile başlamalıdır.
        </p>
      </div>

      {/* Kasa §4.3 kararı operatöre AÇIKÇA yazılıyor. */}
      <div className="mt-5 rounded border border-border-light bg-surface-subtle p-3">
        <p className="text-[12px] font-medium text-text-main">
          İç rehber — bu iki alan sitede YAYINLANMAZ
        </p>
        <p className="mt-1 text-[11px] leading-5 text-text-muted">
          Kişi başına e-posta ve telefon yayınlamak spam toplayıcılarına doğrudan yem olur.
          Firmanın iletişim bilgisi zaten altbilgide duruyor. Buradaki değerler yalnızca
          panelde görünür.
        </p>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="team-email" className={labelClass}>
              E-posta
            </label>
            <input
              id="team-email"
              type="email"
              maxLength={200}
              value={email}
              disabled={busy}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="team-phone" className={labelClass}>
              Telefon
            </label>
            <input
              id="team-phone"
              type="tel"
              maxLength={30}
              value={phone}
              disabled={busy}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </div>

      <label className="mt-5 flex items-start gap-2.5 text-[13px] text-text-main">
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
            Ayrılan çalışan için <span className="font-medium">silmek yerine burayı
            kapatın</span>: kayıt panelde kalır, sitede görünmez.
          </span>
        </span>
      </label>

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
          disabled={busy || !canSave}
          title={
            canSave ? undefined : "Ad soyad ve en az bir dilde pozisyon girilmelidir."
          }
          onClick={() =>
            onSave(
              {
                fullName: fullName.trim(),
                photoMediaAssetId: photoId,
                email: email.trim() || null,
                phoneNumber: phone.trim() || null,
                isActive,
                texts: texts.map((t) => ({
                  languageId: t.languageId,
                  jobTitle: t.jobTitle.trim() || null,
                  biography: t.biography.trim() || null,
                })),
                socialLinks: links
                  .filter((l) => l.url.trim().length > 0)
                  .map((l) => ({ platform: l.platform as SocialPlatform, url: l.url.trim() })),
              },
              member?.id ?? null,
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
