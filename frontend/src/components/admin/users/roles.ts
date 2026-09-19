/**
 * Rol etiketleri — backend RoleNames ile birebir. Sıra yetki genişliğine göre.
 * Açıklamalar backend'in Roles tablosundan gelir (RoleOption.description);
 * burası yalnızca ad → Türkçe etiket.
 */
export const ROLE_LABEL: Record<string, string> = {
  Admin: "Admin",
  ExportOperator: "İhracat Operatörü",
  QualityLogistics: "Kalite ve Lojistik",
  ContentEditor: "İçerik Editörü",
  Translator: "Çevirmen",
};

export function roleLabel(name: string): string {
  return ROLE_LABEL[name] ?? name;
}
