/**
 * ASP.NET Core ProblemDetails / ValidationProblemDetails yanıtını okunur bir
 * cümleye çevirir.
 *
 * SIRA ÖNEMLİ: alan hataları (`errors` sözlüğü) en önde gelir. Backend
 * "EstimatedValueEur negatif olamaz" diyorsa, operatöre bunu söylemek genel
 * "Bir veya daha fazla doğrulama hatası oluştu" başlığından kat kat
 * kullanışlıdır.
 *
 * "Bir hata oluştu" gibi genel bir metne ASLA düşülmez (DESIGN_SYSTEM.md):
 * en kötü ihtimalle durum kodu yazılır ki operatör destek isterken elinde bir
 * şey olsun.
 */
export async function readProblem(response: Response): Promise<string> {
  try {
    const problem = (await response.json()) as {
      detail?: string;
      title?: string;
      errors?: Record<string, string[]>;
      error?: string;
    };

    const fieldErrors = Object.values(problem.errors ?? {}).flat();
    if (fieldErrors.length > 0) return fieldErrors.join(" ");

    return (
      problem.detail ??
      problem.error ??
      problem.title ??
      `Sunucu ${response.status} döndürdü.`
    );
  } catch {
    return `Sunucu ${response.status} döndürdü.`;
  }
}
