import type { ReactNode } from "react";
import type { ProductStatus } from "@/lib/api-types";

/**
 * Ürün ekranının form ve gösterim primitifleri.
 *
 * NEDEN TEK DOSYA: net ağırlık, koli ölçüsü, MOQ, tedarik süresi, depolama
 * sıcaklığı ve nem — hepsi aynı "min – max + birim" desenidir. Bu desen altı
 * ayrı yerde elle yazılırsa ayraç genişliği, birim kutusu ve boş-zorunlu
 * kenarlığı ekranın her köşesinde bir tık kayar. Tek kaynakta durur.
 *
 * Bu tur SALT OKUMA: alanlar defaultValue ile dolar, readOnly değildir ama
 * hiçbir form submit etmez. Bu yüzden burada state yok — hepsi sunucu bileşeni.
 */

/* ── Ortak sınıflar ───────────────────────────────────────────────────── */

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2";

/**
 * Boş-zorunlu alan kesikli kenarlık taşır (DESIGN_SYSTEM.md §7).
 * Kırmızı/hata değil: alan yanlış değil, henüz toplanmamış.
 */
function control(empty: boolean, extra = ""): string {
  return [
    "h-input w-full rounded bg-card px-3 text-[13px] text-text-main",
    "transition-colors duration-[120ms] placeholder:text-text-faint",
    empty ? "border border-dashed border-border-light" : "border border-border-light",
    FOCUS,
    extra,
  ].join(" ");
}

/** Etiketin yanındaki 6px ochre nokta — "bu alan zorunlu ve boş". */
export function MissingDot({ title }: { title?: string }) {
  return (
    <span
      aria-hidden
      title={title ?? "Zorunlu alan, henüz boş"}
      className="inline-block size-1.5 shrink-0 rounded-full bg-status-warning-fg align-middle"
    />
  );
}

/* ── Alan sarmalayıcı ─────────────────────────────────────────────────── */

interface FieldProps {
  label: string;
  /** Etiketin bağlandığı ilk kontrolün id'si. Çoklu kontrolde boş bırakılır. */
  htmlFor?: string;
  /** Zorunlu ve boş: etiket yanına ochre nokta, kontrole kesikli kenarlık. */
  missing?: boolean;
  /** Alanın altındaki küçük açıklama. */
  note?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Etiket HER ZAMAN input'un ÜSTÜNDE (DESIGN_SYSTEM.md erişilebilirlik kuralı).
 * Placeholder etiket yerine kullanılmaz: kullanıcı yazmaya başlayınca etiket
 * kaybolursa alanın ne olduğu unutulur.
 */
export function Field({
  label,
  htmlFor,
  missing,
  note,
  className = "",
  children,
}: FieldProps) {
  return (
    <div className={className}>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
      >
        {label}
        {missing && <MissingDot />}
      </label>

      {children}

      {note && <p className="mt-1 text-[11px] text-text-muted">{note}</p>}
    </div>
  );
}

/* ── Tekil kontroller ─────────────────────────────────────────────────── */

interface TextInputProps {
  id: string;
  name?: string;
  value?: string | null;
  placeholder?: string;
  mono?: boolean;
  className?: string;
}

export function TextInput({
  id,
  name,
  value,
  placeholder,
  mono,
  className = "",
}: TextInputProps) {
  const empty = value === null || value === undefined || value === "";

  return (
    <input
      id={id}
      name={name ?? id}
      type="text"
      defaultValue={value ?? ""}
      placeholder={placeholder}
      className={control(empty, `${mono ? "font-mono" : ""} ${className}`)}
    />
  );
}

interface NumberInputProps {
  id: string;
  name?: string;
  value?: number | string | null;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}

export function NumberInput({
  id,
  name,
  value,
  placeholder,
  className = "",
  ariaLabel,
}: NumberInputProps) {
  const empty = value === null || value === undefined || value === "";

  return (
    <input
      id={id}
      name={name ?? id}
      type="number"
      inputMode="decimal"
      aria-label={ariaLabel}
      defaultValue={value ?? ""}
      placeholder={placeholder}
      className={control(empty, `text-right tabular-nums ${className}`)}
    />
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectInputProps {
  id: string;
  name?: string;
  value?: string | null;
  options: SelectOption[];
  /** Değer yokken görünen ilk satır. */
  emptyLabel?: string;
  className?: string;
  ariaLabel?: string;
}

export function SelectInput({
  id,
  name,
  value,
  options,
  emptyLabel = "Seçilmedi",
  className = "",
  ariaLabel,
}: SelectInputProps) {
  const empty = value === null || value === undefined || value === "";

  return (
    <select
      id={id}
      name={name ?? id}
      aria-label={ariaLabel}
      defaultValue={value ?? ""}
      className={control(empty, className)}
    >
      <option value="">{emptyLabel}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/* ── Aralık deseni: min – max + birim ─────────────────────────────────── */

interface RangeFieldProps {
  label: string;
  /** Kontrol id'lerinin ön eki: `${id}-min`, `${id}-max`, `${id}-unit`. */
  id: string;
  min: number | null;
  max: number | null;
  /** Birim kutusu 72px sabit. Tek seçenekli de olsa kutu korunur — hizalama için. */
  unitOptions: SelectOption[];
  unitValue?: string | null;
  placeholderMin?: string;
  placeholderMax?: string;
  /** Zorunlu-boş görünümü (kesikli kenarlık + ochre nokta). */
  missing?: boolean;
  note?: string;
  className?: string;
}

/**
 * Bu ekranın en çok tekrar eden deseni: iki sayı, arada sabit 24px em-dash,
 * sonunda 72px birim kutusu. Ayraç sabit genişlikte çünkü değişken genişlikte
 * bir tire, alt alta gelen dört aralığın optik hizasını bozar.
 */
export function RangeField({
  label,
  id,
  min,
  max,
  unitOptions,
  unitValue,
  placeholderMin,
  placeholderMax,
  missing,
  note,
  className,
}: RangeFieldProps) {
  return (
    <Field
      label={label}
      htmlFor={`${id}-min`}
      missing={missing}
      note={note}
      className={className}
    >
      <div className="flex items-center">
        <NumberInput
          id={`${id}-min`}
          value={min}
          placeholder={placeholderMin}
          ariaLabel={`${label} — asgari`}
          className="rounded-r-none"
        />

        <span
          aria-hidden
          className="w-6 shrink-0 text-center text-[13px] text-text-muted"
        >
          —
        </span>

        <NumberInput
          id={`${id}-max`}
          value={max}
          placeholder={placeholderMax}
          ariaLabel={`${label} — azami`}
          className="rounded-l-none"
        />

        <div className="ml-2 w-[72px] shrink-0">
          <SelectInput
            id={`${id}-unit`}
            value={unitValue ?? unitOptions[0]?.value ?? ""}
            options={unitOptions}
            emptyLabel="—"
            ariaLabel={`${label} — birim`}
            className="px-2"
          />
        </div>
      </div>
    </Field>
  );
}

/* ── Üçlü ölçü: uzunluk × genişlik × yükseklik + birim ────────────────── */

interface DimensionFieldProps {
  label: string;
  id: string;
  length: number | null;
  width: number | null;
  height: number | null;
  unitOptions: SelectOption[];
  placeholder?: string;
  missing?: boolean;
  note?: string;
  className?: string;
}

export function DimensionField({
  label,
  id,
  length,
  width,
  height,
  unitOptions,
  placeholder = "örn. 40 × 30 × 18",
  missing,
  note,
  className,
}: DimensionFieldProps) {
  const parts: [string, number | null, string][] = [
    ["length", length, "uzunluk"],
    ["width", width, "genişlik"],
    ["height", height, "yükseklik"],
  ];

  // Yer tutucu üç kutuya bölünür: tek bir kutuda "40 × 30 × 18" yazmak,
  // kullanıcının hepsini oraya yazmasına yol açar.
  const hints = placeholder.replace(/^örn\.\s*/, "").split("×").map((s) => s.trim());

  return (
    <Field
      label={label}
      htmlFor={`${id}-length`}
      missing={missing}
      note={note ?? `Yer tutucu: ${placeholder}`}
      className={className}
    >
      <div className="flex items-center">
        {parts.map(([key, value, tr], index) => (
          <div key={key} className="flex min-w-0 flex-1 items-center">
            <NumberInput
              id={`${id}-${key}`}
              value={value}
              placeholder={hints[index] ?? ""}
              ariaLabel={`${label} — ${tr}`}
            />
            {index < parts.length - 1 && (
              <span
                aria-hidden
                className="w-6 shrink-0 text-center text-[13px] text-text-muted"
              >
                ×
              </span>
            )}
          </div>
        ))}

        <div className="ml-2 w-[72px] shrink-0">
          <SelectInput
            id={`${id}-unit`}
            value={unitOptions[0]?.value ?? ""}
            options={unitOptions}
            emptyLabel="—"
            ariaLabel={`${label} — birim`}
            className="px-2"
          />
        </div>
      </div>
    </Field>
  );
}

/* ── Değer + birim ikilisi (MOQ gibi) ─────────────────────────────────── */

interface ValueUnitFieldProps {
  label: string;
  id: string;
  value: number | null;
  unitValue: string | null;
  unitOptions: SelectOption[];
  placeholder?: string;
  missing?: boolean;
  note?: string;
  className?: string;
}

export function ValueUnitField({
  label,
  id,
  value,
  unitValue,
  unitOptions,
  placeholder,
  missing,
  note,
  className,
}: ValueUnitFieldProps) {
  return (
    <Field
      label={label}
      htmlFor={`${id}-value`}
      missing={missing}
      note={note}
      className={className}
    >
      <div className="flex items-center">
        <NumberInput
          id={`${id}-value`}
          value={value}
          placeholder={placeholder}
          ariaLabel={`${label} — değer`}
        />
        <div className="ml-2 w-[112px] shrink-0">
          <SelectInput
            id={`${id}-unit`}
            value={unitValue}
            options={unitOptions}
            emptyLabel="Birim"
            ariaLabel={`${label} — birim`}
            className="px-2"
          />
        </div>
      </div>
    </Field>
  );
}

/* ── Segment (radyo grubu) ────────────────────────────────────────────── */

interface SegmentFieldProps {
  label: string;
  name: string;
  options: SelectOption[];
  value: string | null;
  note?: string;
  className?: string;
}

/**
 * Segment kontrolü. Radyo grubudur — açılır liste değil: seçenek sayısı sabit
 * ve az, hepsini aynı anda görmek karşılaştırmayı kolaylaştırır.
 * Aktif segment sage-deep dolgu + beyaz metin (7.1:1 kontrast).
 */
export function SegmentField({
  label,
  name,
  options,
  value,
  note,
  className,
}: SegmentFieldProps) {
  return (
    <Field label={label} missing={!value} note={note} className={className}>
      <fieldset>
        <legend className="sr-only">{label}</legend>

        <div className="flex h-input w-full overflow-hidden rounded border border-border-light">
          {options.map((option, index) => (
            <span key={option.value} className="relative flex min-w-0 flex-1">
              <input
                type="radio"
                id={`${name}-${option.value}`}
                name={name}
                value={option.value}
                defaultChecked={value === option.value}
                className="peer sr-only"
              />
              <label
                htmlFor={`${name}-${option.value}`}
                className={[
                  "flex w-full cursor-pointer items-center justify-center truncate px-2 text-[12px] text-text-muted",
                  "transition-colors duration-[120ms] hover:bg-surface-subtle",
                  index > 0 ? "border-l border-border-light" : "",
                  "peer-checked:bg-sage-deep peer-checked:font-semibold peer-checked:text-white",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-sage-deep peer-focus-visible:-outline-offset-2",
                ].join(" ")}
              >
                {option.label}
              </label>
            </span>
          ))}
        </div>
      </fieldset>
    </Field>
  );
}

/* ── Açma/kapama ──────────────────────────────────────────────────────── */

interface ToggleFieldProps {
  label: string;
  id: string;
  checked: boolean;
  description?: string;
  className?: string;
}

/**
 * Anahtar. Ray radius 4 — tam yuvarlak kapsül geometrisi bu panelde yasak
 * (DESIGN_SYSTEM.md §10), anahtar da o dile uyar.
 */
export function ToggleField({
  label,
  id,
  checked,
  description,
  className = "",
}: ToggleFieldProps) {
  return (
    <div className={className}>
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
        {label}
      </span>

      {/* Ray, topuz ve metin input'un KARDEŞİ olmak zorunda: Tailwind'in peer
          varyantı kardeş seçicisine derlenir, torun elemanda çalışmaz. */}
      <label
        htmlFor={id}
        className="relative flex h-input cursor-pointer items-center gap-3 rounded border border-border-light bg-card px-3"
      >
        <input
          id={id}
          name={id}
          type="checkbox"
          defaultChecked={checked}
          className="peer sr-only"
        />

        <span
          aria-hidden
          className={[
            "h-5 w-9 shrink-0 rounded-badge border border-border-light bg-surface-subtle",
            "transition-colors duration-[120ms]",
            "peer-checked:border-sage-deep peer-checked:bg-sage-deep",
            "peer-focus-visible:outline-2 peer-focus-visible:outline-sage-deep peer-focus-visible:outline-offset-2",
          ].join(" ")}
        />

        <span
          aria-hidden
          className="pointer-events-none absolute left-[14px] top-1/2 size-3.5 -translate-y-1/2 rounded-[2px] bg-white transition-transform duration-[120ms] peer-checked:translate-x-4"
        />

        <span className="text-[13px] text-text-main peer-checked:hidden">
          Hayır
        </span>
        <span className="hidden text-[13px] text-text-main peer-checked:inline">
          Evet
        </span>
      </label>

      {description && (
        <p className="mt-1 text-[11px] text-text-muted">{description}</p>
      )}
    </div>
  );
}

/* ── Salt okunur gösterim ─────────────────────────────────────────────── */

/** Tanım listesi satırı — kilitli çeşit bloğu ve coğrafi işaret kartı için. */
export function DefinitionRow({
  term,
  children,
  mono,
}: {
  term: string;
  children: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-row-rule py-2 last:border-b-0">
      <dt className="text-[12px] text-text-muted">{term}</dt>
      <dd
        className={[
          "text-right text-[13px] text-text-main",
          mono ? "font-mono" : "",
        ].join(" ")}
      >
        {children}
      </dd>
    </div>
  );
}

/** Veri yoksa hep aynı işaret: em-dash, muted. Sıfır ile karıştırılmasın. */
export function EmptyValue({ hint }: { hint?: string }) {
  return (
    <span className="text-text-faint" title={hint}>
      —
    </span>
  );
}

/* ── Doluluk metresi ──────────────────────────────────────────────────── */

/**
 * 6px doluluk metresi. Animasyon yok (DESIGN_SYSTEM.md §10) — değer
 * yüklendiği anda doğru genişlikte durur.
 */
export function Meter({
  percent,
  className = "",
  label,
}: {
  percent: number;
  className?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div
      role="meter"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={`h-1.5 w-full overflow-hidden rounded-[2px] bg-row-rule ${className}`}
    >
      <div
        className="h-full bg-sage-deep"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

/* ── Ürün durum rozeti ────────────────────────────────────────────────── */

/**
 * StatusPill teklif talebi durumlarına tiplenmiş; ürün durumu ayrı bir enum.
 * Geometri birebir aynı: 22px, radius 4, 6px nokta + KELİME — renk tek
 * taşıyıcı değil.
 */
const PRODUCT_STATUS_STYLES: Record<
  ProductStatus,
  { label: string; fg: string; bg: string; border?: string }
> = {
  Draft: { label: "Taslak", fg: "#5A6250", bg: "#FFFFFF", border: "#C3CBB8" },
  Published: { label: "Yayında", fg: "#3D5535", bg: "#E3EBDB" },
  Archived: { label: "Arşivde", fg: "#5A6250", bg: "#EEF0EA" },
};

export function ProductStatusPill({ status }: { status: ProductStatus }) {
  const style = PRODUCT_STATUS_STYLES[status] ?? {
    label: status,
    fg: "#5A6250",
    bg: "#EEF0EA",
  };

  return (
    <span
      className="inline-flex h-[22px] items-center gap-1.5 rounded-badge px-2 text-[11px] font-semibold"
      style={{
        color: style.fg,
        backgroundColor: style.bg,
        border: style.border ? `1px solid ${style.border}` : undefined,
      }}
    >
      <span
        aria-hidden
        className="size-1.5 rounded-full"
        style={{ backgroundColor: style.fg }}
      />
      {style.label}
    </span>
  );
}

/** Eksik alan sayacı rozeti — ochre, 22px, radius 4. */
export function MissingCountBadge({ count }: { count: number }) {
  if (count === 0) {
    return (
      <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-success-bg px-2 text-[11px] font-semibold text-status-success-fg">
        <span aria-hidden className="size-1.5 rounded-full bg-status-success-fg" />
        Tamam
      </span>
    );
  }

  return (
    <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-warning-bg px-2 text-[11px] font-semibold text-status-warning-fg">
      <span aria-hidden className="size-1.5 rounded-full bg-status-warning-fg" />
      {count} alan eksik
    </span>
  );
}

/* ── Kart bölümü ──────────────────────────────────────────────────────── */

interface SectionCardProps {
  id: string;
  title: string;
  description?: string;
  /** Başlık sağındaki sayaç/rozet. */
  aside?: ReactNode;
  children: ReactNode;
}

/**
 * Bölüm kartı. Kart = 1px kenarlık, gölge YOK (DESIGN_SYSTEM.md §6).
 * scroll-mt: 56px topbar + 16px nefes payı — bölüm menüsünden atlandığında
 * başlık çubuğun altında kalmasın.
 */
export function SectionCard({
  id,
  title,
  description,
  aside,
  children,
}: SectionCardProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-[72px] rounded border border-border-light bg-card"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-light px-6 py-4">
        <div className="min-w-0">
          <h2
            id={`${id}-title`}
            className="text-[15px] font-semibold text-text-main"
          >
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-[12px] text-text-muted">{description}</p>
          )}
        </div>

        {aside}
      </header>

      <div className="p-6">{children}</div>
    </section>
  );
}
