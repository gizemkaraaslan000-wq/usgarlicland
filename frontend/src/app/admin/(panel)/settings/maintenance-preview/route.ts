import { NextResponse, type NextRequest } from "next/server";
import { readMaintenanceState, renderMaintenanceHtml } from "@/lib/maintenance";

/**
 * Bakım sayfasının önizlemesi — kasa: Bakim-Modu §6.
 *
 * ── NEDEN AYRI BİR ADRES GEREKİYOR ───────────────────────────────────────
 * Yönetici bakım sırasında siteyi NORMAL görür (§4.4, oturumu var). Yani
 * kendi kapattığı sayfayı kendi göremez. Ziyaretçinin ne gördüğünü kontrol
 * etmenin tek yolu bu adres.
 *
 * ── /admin ALTINDA, BİLİNÇLİ ─────────────────────────────────────────────
 * Vekilin bakım kapısı /admin'e hiç girmez, oturum kapısı ise girer: önizleme
 * bakım açıkken de çalışır ve yalnızca oturumu olana açılır.
 *
 * ── 200 DÖNER, 503 DEĞİL ─────────────────────────────────────────────────
 * Bu bir arıza bildirimi değil, bir önizleme. 503 dönseydi tarayıcı ve
 * uzantılar bunu gerçek bir kesinti sanardı.
 *
 * KAYDEDİLMİŞ durumu gösterir; formdaki değişiklikler kaydedilene dek burada
 * görünmez. Kartın içindeki not bunu açıkça söylüyor.
 */
export async function GET(request: NextRequest) {
  const state = await readMaintenanceState();
  const lang = request.nextUrl.searchParams.get("lang") ?? "tr";

  // state null olabilir (uç yanıt vermedi): renderMaintenanceHtml bu durumda
  // gömülü yedek metinle sayfayı yine de basar. Önizlemenin boş dönmesi,
  // "metnim yok" ile "API kapalı"yı ayırt edilemez hâle getirirdi.
  return new NextResponse(renderMaintenanceHtml(state, lang), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex",
      "Cache-Control": "no-store",
    },
  });
}
