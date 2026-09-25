using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Npgsql;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Common;
using USGarlicLand.Application.Notifications;
using USGarlicLand.Application.Rfq;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Teklif talepleri (RFQ). İki ayrı tüketicisi var:
/// public site formu (POST) ve admin paneli "Teklif Talepleri" ekranı (GET/PUT).
///
/// QuoteRequest'te rowversion YOKTUR (yalnızca Product taşır), bu yüzden PUT
/// eşzamanlılık jetonu almaz. Panelde aynı talebi iki operatörün aynı anda
/// güncellemesi nadirdir ve son yazan kazanır; asıl koruma, her durum
/// değişikliğinin QuoteRequestStatusHistory'e ayrı satır olarak düşmesidir —
/// üzerine yazılan bir geçiş bile geçmişte görünür kalır.
/// </summary>
[ApiController]
[Route("api/[controller]")]
// Sınıf AdminPanel ile kapalı; public form ucu (POST) [AllowAnonymous] ile bilinçli olarak açık.
[Authorize(Policy = AuthorizationPolicies.RfqRead)]
public class QuoteRequestsController(
    AppDbContext db,
    ICurrentUserProvider currentUser,
    IEmailSender emailSender,
    ILogger<QuoteRequestsController> logger) : ControllerBase
{
    /// <summary>Won/Lost/Irrelevant kapanış durumlarıdır: ClosedAt bunlara girişte damgalanır.</summary>
    private static readonly QuoteRequestStatus[] ClosedStatuses =
    [
        QuoteRequestStatus.Won,
        QuoteRequestStatus.Lost,
        QuoteRequestStatus.Irrelevant
    ];

    /// <summary>
    /// Panel tablosunu besleyen sayfalı liste.
    /// Filtreler AND'lenir; hiçbiri verilmezse tüm (silinmemiş) talepler döner —
    /// global query filter soft-delete edilmişleri zaten düşürüyor.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<QuoteRequestListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<QuoteRequestListItemDto>>> GetList(
        [FromQuery] QuoteRequestListQuery query,
        CancellationToken ct)
    {
        var source = db.QuoteRequests.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            // Operatör panelde ya firma adını ya da müşterinin e-postada yazdığı
            // referans numarasını arıyor; tek kutu her ikisini de karşılıyor.
            var term = query.Search.Trim();
            source = source.Where(x =>
                x.CompanyLegalName.Contains(term) ||
                x.ReferenceNo.Contains(term) ||
                x.CorporateEmail.Contains(term));
        }

        if (query.CountryId is { } countryId)
            source = source.Where(x => x.CountryId == countryId);

        if (query.Status is { } status)
            source = source.Where(x => x.Status == status);

        if (query.AssignedUserId is { } assignedUserId)
            source = source.Where(x => x.AssignedUserId == assignedUserId);

        if (query.CreatedFrom is { } createdFrom)
            source = source.Where(x => x.CreatedAt >= createdFrom.Date);

        // Bitiş günü DAHİL: kullanıcı 12 Mart seçtiğinde 12 Mart 23:59'daki kayıt da gelmeli.
        if (query.CreatedTo is { } createdTo)
            source = source.Where(x => x.CreatedAt < createdTo.Date.AddDays(1));

        source = ApplySort(source, query.SortBy, query.SortDescending);

        var totalCount = await source.CountAsync(ct);

        var items = await source
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(x => new QuoteRequestListItemDto(
                x.Id,
                x.ReferenceNo,
                x.CompanyLegalName,
                x.ContactPerson,
                x.CorporateEmail,
                x.CountryId,
                x.Country.IsoAlpha2,
                x.Country.NameTr,
                x.VolumeAmount,
                x.VolumeUnit,
                x.Incoterm != null ? x.Incoterm.Code : null,
                x.DischargePortText,
                x.Status,
                x.EstimatedValueEur,
                x.AssignedUserId,
                x.AssignedUser != null ? x.AssignedUser.Initials : null,
                x.CreatedAt,
                x.Items.Count))
            .ToListAsync(ct);

        return Ok(PagedResult<QuoteRequestListItemDto>.Create(items, query.Page, query.PageSize, totalCount));
    }

    /// <summary>
    /// Detay çekmecesi: form alanları + talep edilen ürünler + durum geçmişi.
    /// Tek sorguda (split etmeden) çekilir; bir talebin ürün ve geçmiş satırı
    /// onlu sayılarda kaldığı için kartezyen patlama riski yok.
    /// </summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(QuoteRequestDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<QuoteRequestDetailDto>> GetById(int id, CancellationToken ct)
    {
        var dto = await ProjectDetail(db.QuoteRequests.AsNoTracking().Where(x => x.Id == id))
            .FirstOrDefaultAsync(ct);

        return dto is null ? NotFound() : Ok(dto);
    }

    /// <summary>
    /// RFQ formunun gönderimi. ReferenceNo, Status, Source, ConsentAt ve istemci
    /// imzası (IP/UserAgent) sunucuda üretilir — istemciden gelen böyle bir değere güvenilmez.
    ///
    /// ✅ AÇILDI — Faz 5 (Teklif Formu).
    /// Bu uç TASARIM GEREĞİ ANONİMDİR: public sitedeki teklif formu buraya POST eder
    /// ve alıcının hesabı yoktur. Sınıf seviyesindeki [Authorize] burada
    /// [AllowAnonymous] ile deliniyor — controller'ın diğer TÜM uçları kapalı kalır.
    ///
    /// Anonim açılan bir yazma ucu iki koruma taşır:
    ///  • Hız sınırı: IP başına saatte 5 gönderim ("public-form" politikası,
    ///    SystemSettings.RfqRateLimitPerHour ile hizalı). Kaba kuvvetle form
    ///    doldurup veritabanını şişirmeye karşı.
    ///  • Daraltılmış yanıt: QuoteRequestReceiptDto — admin detayı DÖNMEZ.
    ///    Gerekçe aşağıda, yanıtın üretildiği yerde.
    ///
    /// KVKK onayı olmadan kayıt açılmaz; onay zaman damgası sunucudan konur.
    /// </summary>
    [HttpPost]
    [AllowAnonymous]
    [EnableRateLimiting("public-form")]
    [ProducesResponseType(typeof(QuoteRequestReceiptDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<QuoteRequestReceiptDto>> Create(
        [FromBody] CreateQuoteRequestRequest request,
        CancellationToken ct)
    {
        /*
         * TUZAK ALAN (kasa §4.1). Bota "reddedildi" demek hangi alanın tuzak
         * olduğunu öğretir; bu yüzden gerçekçi görünen SAHTE bir makbuz döner ve
         * kayıt açılmaz. Günlüğe yalnızca IP — gövde kişisel veri olabilir.
         */
        if (!string.IsNullOrWhiteSpace(request.Nickname))
        {
            logger.LogWarning("Teklif formu tuzak alanı doldu — bot şüphesi. IP: {Ip}",
                HttpContext.Connection.RemoteIpAddress?.ToString());
            return StatusCode(StatusCodes.Status201Created, new QuoteRequestReceiptDto(
                $"XX-{DateTime.UtcNow.Year}-{Random.Shared.Next(1000, 9999)}", DateTime.UtcNow, request.ProductIds.Length));
        }

        // ── KVKK: onay yoksa kayıt HİÇ açılmaz ──
        // Kişisel veri (ad, kurumsal e-posta, telefon) açık rıza olmadan işlenemez;
        // "sonra onaylatırız" diye taslak kayıt bırakmak da ihlaldir.
        if (!request.ConsentGiven)
        {
            ModelState.AddModelError(
                nameof(request.ConsentGiven),
                "Kişisel verilerin işlenmesine ilişkin açık rıza olmadan teklif talebi oluşturulamaz.");
        }

        // Enum'lar JSON'dan sayı olarak da bağlanabildiği için tanımlı olduklarını doğruluyoruz;
        // aksi halde veritabanına "17" gibi anlamsız bir metin yazılır.
        ValidateEnum(request.VolumeUnit, nameof(request.VolumeUnit));
        ValidateEnum(request.Frequency, nameof(request.Frequency));
        ValidateEnum(request.ShipmentWindow, nameof(request.ShipmentWindow));

        var country = await db.Countries.AsNoTracking()
            .Where(c => c.Id == request.CountryId)
            .Select(c => new { c.Id, c.IsoAlpha2 })
            .FirstOrDefaultAsync(ct);

        if (country is null)
            ModelState.AddModelError(nameof(request.CountryId), "Geçersiz ülke.");

        if (request.IncotermId is { } incotermId &&
            !await db.Incoterms.AnyAsync(i => i.Id == incotermId, ct))
        {
            ModelState.AddModelError(nameof(request.IncotermId), "Geçersiz teslim şekli.");
        }

        if (request.DischargePortId is { } portId &&
            !await db.Ports.AnyAsync(p => p.Id == portId, ct))
        {
            ModelState.AddModelError(nameof(request.DischargePortId), "Geçersiz boşaltma limanı.");
        }

        // Aynı ürün formda iki kez işaretlenemez ama istemci yine de tekrar gönderebilir;
        // (QuoteRequestId, ProductId) benzersiz olduğu için önce tekilleştiriyoruz.
        var productIds = request.ProductIds.Distinct().ToArray();
        // Yalnızca YAYINDAKİ ürünler: anonim form taslak ya da arşivlenmiş ürünün
        // kimliğini bağlayamamalı (hangi kimliklerin var olduğunu da sızdırmamalı).
        var existingProductIds = await db.Products.AsNoTracking()
            .Where(p => productIds.Contains(p.Id) && p.Status == ProductStatus.Published)
            .Select(p => p.Id)
            .ToListAsync(ct);

        var missingProductIds = productIds.Except(existingProductIds).ToArray();
        if (missingProductIds.Length > 0)
        {
            ModelState.AddModelError(
                nameof(request.ProductIds),
                $"Geçersiz ürün kimlikleri: {string.Join(", ", missingProductIds)}");
        }

        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var now = DateTime.UtcNow;

        /*
         * Formun dili → Language.Id. Yalnızca AKTİF ve tanınan kod eşlenir;
         * eşleşmezse null — kayıt yine açılır, panel o satırı "bilinmiyor"
         * olarak sayar. Küçük harfe çevrilir: istemci "EN" de gönderebilir.
         */
        int? submittedLanguageId = null;
        if (!string.IsNullOrWhiteSpace(request.LanguageCode))
        {
            var code = request.LanguageCode.Trim().ToLowerInvariant();
            submittedLanguageId = await db.Languages
                .Where(l => l.IsActive && l.Code == code)
                .Select(l => (int?)l.Id)
                .FirstOrDefaultAsync(ct);
        }

        var entity = new QuoteRequest
        {
            ReferenceNo = await GenerateReferenceNoAsync(country!.Id, country.IsoAlpha2, now.Year, ct),

            CompanyLegalName = request.CompanyLegalName.Trim(),
            ContactPerson = request.ContactPerson.Trim(),
            CorporateEmail = request.CorporateEmail.Trim(),
            PhoneCountryCode = request.PhoneCountryCode,
            PhoneNumber = request.PhoneNumber,
            CountryId = country.Id,
            DischargePortText = request.DischargePortText,
            DischargePortId = request.DischargePortId,
            VatOrRegistrationNo = request.VatOrRegistrationNo,
            Website = request.Website,

            VolumeAmount = request.VolumeAmount,
            VolumeUnit = request.VolumeUnit,
            Frequency = request.Frequency,
            IncotermId = request.IncotermId,
            ShipmentWindow = request.ShipmentWindow,

            SpecialRequirements = request.SpecialRequirements,
            RequestsCatalogue = request.RequestsCatalogue,
            RequestsSamples = request.RequestsSamples,

            // Onay ve damgası birlikte saklanır: KVKK ispat yükümlülüğü "ne zaman"ı da ister.
            ConsentGiven = true,
            ConsentAt = now,

            Status = QuoteRequestStatus.New,
            Source = QuoteRequestSource.WebForm,
            SubmittedLanguageId = submittedLanguageId,

            // Spam analizi için istemci imzası; kişisel veri değil, güvenlik kaydıdır.
            IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString(),
            UserAgent = Request.Headers.UserAgent.ToString() is { Length: > 0 } ua ? ua : null
        };

        foreach (var productId in productIds)
            entity.Items.Add(new QuoteRequestItem { ProductId = productId });

        // Zaman çizelgesinin ilk halkası: talebin doğduğu an da bir durum geçişidir.
        // FromStatus null = "yoktan New'e".
        entity.StatusHistory.Add(new QuoteRequestStatusHistory
        {
            FromStatus = null,
            ToStatus = QuoteRequestStatus.New
        });

        db.QuoteRequests.Add(entity);

        // ReferenceNo sayım tabanlı üretiliyor; iki talep aynı anda gelirse aynı
        // numarayı alıp unique index'e takılabilir. Kalıcı çözüm SEQUENCE (Faz 2.8),
        // o zamana kadar tek sefer yeniden üretip dener — alıcının formu 500 görmesin.
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (IsDuplicateReferenceNo(ex))
        {
            entity.ReferenceNo = await GenerateReferenceNoAsync(country.Id, country.IsoAlpha2, now.Year, ct);
            await db.SaveChangesAsync(ct);
        }

        /*
         * Yanıt MAKBUZDUR, admin detayı DEĞİL.
         *
         * Bu uç artık anonim. QuoteRequestDetailDto döndürmek, her gönderene
         * InternalNotes / AssignedUser / EstimatedValueEur / StatusHistory
         * alanlarını — yani panelin iç veri şeklini — teslim etmek olurdu.
         * Alanlar oluşturma anında boş olsa bile şeklin kendisi sızıntıdır:
         * admin DTO'suna ileride eklenecek her alan otomatik public'e düşerdi.
         *
         * Gönderenin ihtiyacı olan tek şey referans numarası. Location başlığı
         * yine admin ucunu gösterir; anonim çağıran onu izleyemez, izlememeli de.
         */
        // Kasa §4.4: bildirim kayıttan SONRA denenir ve hiçbir durumda yanıtı düşürmez.
        await NotifySalesAsync(entity, ct);

        var receipt = new QuoteRequestReceiptDto(
            entity.ReferenceNo,
            entity.CreatedAt,
            entity.Items.Count);

        return CreatedAtAction(nameof(GetById), new { id = entity.Id }, receipt);
    }

    /// <summary>
    /// Panelin CRM güncellemesi: durum, sahiplik, tahmini değer ve iç not.
    /// Müşteri beyanı (form alanları) bilinçli olarak güncellenmez.
    /// </summary>
    [HttpPut("{id:int}")]
    // Durum, atama ve not değiştirmek teklif ekibinin işi. RfqWrite tanımlıydı ama bu
    // uca bağlanmamıştı: Çevirmen veya İçerik Editörü bir talebi "Kazanıldı" yapabiliyordu.
    [Authorize(Policy = AuthorizationPolicies.RfqWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] UpdateQuoteRequestRequest request,
        CancellationToken ct)
    {
        ValidateEnum(request.Status, nameof(request.Status));

        if (request.AssignedUserId is { } assignedUserId &&
            !await db.Users.AnyAsync(u => u.Id == assignedUserId, ct))
        {
            ModelState.AddModelError(nameof(request.AssignedUserId), "Geçersiz kullanıcı.");
        }

        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        // Güncelleme yapılacağı için AsNoTracking YOK — değişiklik izleme gerekli.
        var entity = await db.QuoteRequests.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();

        var previousStatus = entity.Status;
        var statusChanged = previousStatus != request.Status;

        if (statusChanged)
        {
            var now = DateTime.UtcNow;

            // İlk yanıt süresi metriği: New'den çıkış = talebe ilk kez dokunulduğu an.
            // Yalnızca bir kez damgalanır, sonraki geçişler bozmaz.
            if (previousStatus == QuoteRequestStatus.New && entity.FirstRespondedAt is null)
                entity.FirstRespondedAt = now;

            if (ClosedStatuses.Contains(request.Status))
            {
                entity.ClosedAt = now;
            }
            else if (ClosedStatuses.Contains(previousStatus))
            {
                // Kapanmış bir talep yeniden açıldıysa eski kapanış damgası yanıltıcı olur;
                // "açık teklif" raporları ClosedAt'e bakarak eleme yapıyor.
                entity.ClosedAt = null;
            }

            entity.StatusHistory.Add(new QuoteRequestStatusHistory
            {
                FromStatus = previousStatus,
                ToStatus = request.Status,

                // Durum geçişini YAPAN kişi kaydedilir.
                //
                // Buraya daha önce "kimlik doğrulama (Faz 2.1) gelene kadar boş
                // kalır" notu düşülmüştü; Faz 2.1 tamamlandı ve not eskimişti.
                // Sonuç olarak panelin durum geçmişi her satırda "sistem"
                // gösteriyordu — iki kişilik bir operasyonda "bu talebi kim
                // ilerletti" sorusunun cevabı kaybolur.
                ChangedByUserId = currentUser.UserId,
            });
        }

        entity.Status = request.Status;
        entity.AssignedUserId = request.AssignedUserId;
        entity.EstimatedValueEur = request.EstimatedValueEur;
        entity.InternalNotes = request.InternalNotes;

        await db.SaveChangesAsync(ct);

        return NoContent();
    }

    // ─────────────────────────── Yardımcılar ───────────────────────────

    /// <summary>
    /// Referans no: {ÜlkeISO2}-{Yıl}-{4 haneli sıra}, ör. "DE-2026-0001".
    /// Sıra, o ülke ve yıl için mevcut kayıt sayısının bir fazlasıdır.
    ///
    /// NOT (bilinen sınır): sayma ile ekleme arasında ikinci bir istek araya girerse
    /// aynı numara iki kez üretilir ve ReferenceNo üzerindeki benzersiz index
    /// ihlal edilir (istek 500 alır). Public form trafiği saatte birkaç talep
    /// seviyesinde olduğu için şimdilik kabul edilebilir. Kalıcı çözüm Faz 2'de:
    /// ülke+yıl başına ayrı bir sayaç tablosu ya da PostgreSQL SEQUENCE.
    ///
    /// Soft-delete edilmiş kayıtlar da sayılır (IgnoreQueryFilters): benzersiz index
    /// filtresiz olduğu için silinmiş bir kaydın numarası hâlâ "dolu" sayılır.
    /// </summary>
    /// <summary>
    /// PostgreSQL benzersizlik ihlali: SQLSTATE 23505. (SQL Server'dayken
    /// 2601/2627 idi; veritabanı Supabase/PostgreSQL'e taşındı.)
    /// Yalnızca ReferenceNo çakışmasında yeniden denenir; başka bir ihlal yutulmaz.
    /// </summary>
    private static bool IsDuplicateReferenceNo(DbUpdateException ex) =>
        ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } pg &&
        (pg.ConstraintName ?? pg.Message).Contains(nameof(QuoteRequest.ReferenceNo), StringComparison.OrdinalIgnoreCase);

    private async Task<string> GenerateReferenceNoAsync(int countryId, string isoAlpha2, int year, CancellationToken ct)
    {
        var sequence = await db.QuoteRequests
            .IgnoreQueryFilters()
            .CountAsync(x => x.CountryId == countryId && x.CreatedAt.Year == year, ct) + 1;

        return $"{isoAlpha2}-{year}-{sequence:D4}";
    }

    /// <summary>
    /// Detay projeksiyonu tek yerde: GET/{id} ile POST'un 201 gövdesi aynı
    /// şekli döndürmek zorunda, iki kopya kaçınılmaz olarak birbirinden ayrışırdı.
    /// </summary>
    private static IQueryable<QuoteRequestDetailDto> ProjectDetail(IQueryable<QuoteRequest> source) =>
        source.Select(x => new QuoteRequestDetailDto(
            x.Id,
            x.ReferenceNo,
            x.CompanyLegalName,
            x.ContactPerson,
            x.CorporateEmail,
            x.PhoneCountryCode,
            x.PhoneNumber,
            x.CountryId,
            x.Country.IsoAlpha2,
            x.Country.NameTr,
            x.DischargePortText,
            x.DischargePortId,
            x.DischargePort != null ? x.DischargePort.Name : null,
            x.VatOrRegistrationNo,
            x.Website,
            x.VolumeAmount,
            x.VolumeUnit,
            x.Frequency,
            x.IncotermId,
            x.Incoterm != null ? x.Incoterm.Code : null,
            x.ShipmentWindow,
            x.SpecialRequirements,
            x.RequestsCatalogue,
            x.RequestsSamples,
            x.ConsentGiven,
            x.ConsentAt,
            x.Status,
            x.Source,
            x.EstimatedValueEur,
            x.AssignedUserId,
            x.AssignedUser != null ? x.AssignedUser.FullName : null,
            x.AssignedUser != null ? x.AssignedUser.Initials : null,
            x.InternalNotes,
            x.SubmittedLanguageId,
            x.SubmittedLanguage != null ? x.SubmittedLanguage.Code : null,
            x.FirstRespondedAt,
            x.ClosedAt,
            x.CreatedAt,
            x.UpdatedAt,
            x.Items
                .OrderBy(i => i.Id)
                .Select(i => new QuoteRequestItemDto(
                    i.Id,
                    i.ProductId,
                    i.Product.Sku,
                    i.Product.Slug,
                    i.RequestedVolume,
                    i.VolumeUnit,
                    i.Notes))
                .ToList(),
            x.StatusHistory
                // Zaman çizelgesi eskiden yeniye okunur; aynı saniyeye düşen
                // geçişleri Id ayırır (SaveChanges tek damga kullanıyor).
                .OrderBy(h => h.CreatedAt)
                .ThenBy(h => h.Id)
                .Select(h => new QuoteRequestStatusHistoryDto(
                    h.Id,
                    h.FromStatus,
                    h.ToStatus,
                    h.ChangedByUserId,
                    h.ChangedByUser != null ? h.ChangedByUser.FullName : null,
                    h.Note,
                    h.CreatedAt))
                .ToList()));

    /// <summary>
    /// Sıralama. Bilinmeyen SortBy sessizce CreatedAt'e düşer — panelin sütun
    /// başlığı yanlış bir anahtar gönderdiğinde tablo boş kalmasın diye.
    ///
    /// NOT: Status alfabetik sıralanır (enum'lar nvarchar olarak saklanıyor),
    /// yaşam döngüsü sırasına göre DEĞİL. Panel durum sütununda sıralama sunmuyor,
    /// filtreliyor; gerekirse sıralama anahtarı için ayrı bir kolon gerekir.
    /// </summary>
    private static IQueryable<QuoteRequest> ApplySort(IQueryable<QuoteRequest> source, string? sortBy, bool descending)
    {
        var ordered = sortBy?.Trim().ToLowerInvariant() switch
        {
            "referenceno" => descending
                ? source.OrderByDescending(x => x.ReferenceNo)
                : source.OrderBy(x => x.ReferenceNo),

            "companylegalname" => descending
                ? source.OrderByDescending(x => x.CompanyLegalName)
                : source.OrderBy(x => x.CompanyLegalName),

            "status" => descending
                ? source.OrderByDescending(x => x.Status)
                : source.OrderBy(x => x.Status),

            "estimatedvalueeur" => descending
                ? source.OrderByDescending(x => x.EstimatedValueEur)
                : source.OrderBy(x => x.EstimatedValueEur),

            _ => descending
                ? source.OrderByDescending(x => x.CreatedAt)
                : source.OrderBy(x => x.CreatedAt)
        };

        // Eşit değerlerde sayfalar arası tekrar/atlama olmaması için kararlı ikincil anahtar.
        return ordered.ThenByDescending(x => x.Id);
    }

    /// <summary>
    /// Satış ekibine yeni talep bildirimi — kasa Teklif-Formu §4.4: "Teklif talebi
    /// zamana duyarlıdır; bildirim Mesajlar'dakinden daha kritiktir. Gönderim
    /// başarısız olsa bile kayıt kaydedilmeli."
    ///
    /// Önceden HİÇ bildirim yoktu: NotificationType.NewRfqEmail tanımlıydı ama
    /// kullanılmıyordu — yeni talep ancak biri paneli açınca fark ediliyordu.
    ///
    /// E-posta kuyruğa yazılır (arka plan dağıtıcı gönderir); SMTP tanımlı
    /// değilse kuyrukta bekler ve Ayarlar ekranı bunu uyarır. Hiçbir hata
    /// dışarı sızmaz: kayıt zaten yazıldı, alıcı makbuzunu alacak.
    /// </summary>
    private async Task NotifySalesAsync(QuoteRequest entity, CancellationToken ct)
    {
        try
        {
            var enabled = await db.NotificationSettings.AsNoTracking()
                .Where(n => n.NotificationType == NotificationType.NewRfqEmail && n.UserId == null)
                .Select(n => (bool?)n.IsEnabled)
                .FirstOrDefaultAsync(ct);

            // Ayar satırı yoksa bildirim AÇIK sayılır: kaçan bir teklif talebi,
            // fazladan bir e-postadan çok daha pahalıdır.
            if (enabled == false) return;

            var recipient = await db.CompanySettings.AsNoTracking()
                .Select(c => c.Email)
                .FirstOrDefaultAsync(ct);

            if (string.IsNullOrWhiteSpace(recipient))
            {
                logger.LogWarning("Teklif talebi {Ref} için bildirim alıcısı yok (CompanySettings.Email boş).", entity.ReferenceNo);
                return;
            }

            var details = await db.QuoteRequests.AsNoTracking()
                .Where(q => q.Id == entity.Id)
                .Select(q => new
                {
                    Country = q.Country.NameTr,
                    Incoterm = q.Incoterm != null ? q.Incoterm.Code : null,
                    Skus = q.Items.Select(i => i.Product.Sku).ToList(),
                    Language = q.SubmittedLanguage != null ? q.SubmittedLanguage.Code : null,
                })
                .FirstAsync(ct);

            var phone = string.Join(" ", new[] { entity.PhoneCountryCode, entity.PhoneNumber }.Where(p => !string.IsNullOrWhiteSpace(p)));

            var body = string.Join("\n", new[]
            {
                $"Referans: {entity.ReferenceNo}",
                $"Firma: {entity.CompanyLegalName}",
                $"Yetkili: {entity.ContactPerson}",
                $"E-posta: {entity.CorporateEmail}",
                phone.Length > 0 ? $"Telefon: {phone}" : null,
                $"Ülke: {details.Country}",
                entity.DischargePortText is { Length: > 0 } port ? $"Boşaltma limanı: {port}" : null,
                $"Miktar: {entity.VolumeAmount:0.##} {UnitLabel(entity.VolumeUnit)} · {FrequencyLabel(entity.Frequency)}",
                details.Incoterm is not null ? $"Teslim şekli: {details.Incoterm}" : null,
                $"Sevkiyat: {WindowLabel(entity.ShipmentWindow)}",
                details.Skus.Count > 0 ? $"Ürünler: {string.Join(", ", details.Skus)}" : "Ürünler: seçilmedi",
                entity.RequestsSamples ? "Numune istiyor." : null,
                entity.RequestsCatalogue ? "Katalog istiyor." : null,
                details.Language is not null ? $"Form dili: {details.Language} (yanıtı bu dilde verin)" : null,
                entity.SpecialRequirements is { Length: > 0 } special ? $"\nÖzel istekler:\n{special}" : null,
                "\nDurumu panelden güncelleyin: Teklif Talepleri.",
            }.Where(line => line is not null));

            await emailSender.QueueAsync(new EmailMessage(
                To: recipient,
                Subject: $"[Site] Yeni teklif talebi — {entity.ReferenceNo} · {entity.CompanyLegalName}",
                TextBody: body,
                // "Yanıtla" doğrudan alıcıya gider.
                ReplyTo: entity.CorporateEmail), ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "Teklif talebi {Ref} için bildirim kuyruğa yazılamadı.", entity.ReferenceNo);
        }
    }

    // Bildirim e-postası satış ekibi içindir: kod adı ("MetricTon") değil Türkçe etiket.
    private static string UnitLabel(VolumeUnit u) => u switch
    {
        VolumeUnit.Kg => "kg", VolumeUnit.MetricTon => "ton",
        VolumeUnit.Fcl20Reefer => "× 20ft reefer konteyner", VolumeUnit.Fcl40Reefer => "× 40ft reefer konteyner",
        _ => u.ToString(),
    };

    private static string FrequencyLabel(RequestFrequency f) => f switch
    {
        RequestFrequency.Spot => "tek seferlik", RequestFrequency.Monthly => "aylık",
        RequestFrequency.Quarterly => "üç aylık", RequestFrequency.Annual => "yıllık",
        _ => f.ToString(),
    };

    private static string WindowLabel(ShipmentWindow w) => w switch
    {
        ShipmentWindow.Immediate => "hemen", ShipmentWindow.Within15Days => "15 gün içinde",
        ShipmentWindow.Within30Days => "30 gün içinde", ShipmentWindow.NextHarvest => "sonraki hasat",
        _ => w.ToString(),
    };

    /// <summary>Tanımsız enum değerini ModelState'e hata olarak ekler.</summary>
    private void ValidateEnum<TEnum>(TEnum value, string fieldName) where TEnum : struct, Enum
    {
        if (!Enum.IsDefined(value))
            ModelState.AddModelError(fieldName, "Geçersiz değer.");
    }
}
