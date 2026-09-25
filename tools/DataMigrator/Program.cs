using System.Data;
using Microsoft.Data.SqlClient;
using Npgsql;

// ─────────────────────────────────────────────────────────────────────────
// SQL Server → PostgreSQL veri taşıyıcı (tek seferlik, taşıma için)
//
// Şemayı KURMAZ: hedefte EF göçü (InitialPostgres) önceden uygulanmış olmalı.
// Yaptığı tek iş, var olan tabloları satır satır kopyalamak ve kimlik
// sayaçlarını (sequence) son kimliğe çekmek.
//
// Kullanım:
//   dotnet run --project tools/DataMigrator -- "<sqlserver-conn>" "<postgres-conn>"
//
// Kurallar:
//  • Tablo sırası yabancı anahtarlara göre çözülür (önce ebeveyn, sonra çocuk).
//  • Kimlik kolonlarına AÇIK değer yazılır: kayıtlar arası bağlar korunmalı.
//  • Tarihler UTC olarak işaretlenir — SQL Server datetime2 saat dilimi
//    taşımaz, PostgreSQL timestamptz ise Kind=Utc bekler.
//  • Hedefte dolu tablo varsa taşıma DURUR: üzerine yazıp veri karıştırmaktansa
//    kullanıcıya söylemek doğrusudur.
// ─────────────────────────────────────────────────────────────────────────

if (args.Length < 2)
{
    Console.Error.WriteLine("Kullanım: DataMigrator <sqlserver-conn> <postgres-conn> [--force]");
    return 1;
}

var sqlServerConn = args[0];
var postgresConn = args[1];
var force = args.Contains("--force");

await using var pg = new NpgsqlConnection(postgresConn);
await pg.OpenAsync();

await using var ms = new SqlConnection(sqlServerConn);
await ms.OpenAsync();

var tables = await ReadTableOrderAsync(pg);
Console.WriteLine($"Hedefte {tables.Count} tablo bulundu.\n");

// ── Ön kontrol: hedef boş mu? ──
var notEmpty = new List<string>();
foreach (var table in tables)
{
    await using var cmd = new NpgsqlCommand($"SELECT COUNT(*) FROM \"{table}\"", pg);
    if (Convert.ToInt64(await cmd.ExecuteScalarAsync()) > 0) notEmpty.Add(table);
}

if (notEmpty.Count > 0 && !force)
{
    Console.Error.WriteLine("DURDURULDU — hedefte zaten veri var: " + string.Join(", ", notEmpty));
    Console.Error.WriteLine("Üzerine yazmak için --force verin (mevcut satırlar SİLİNİR).");
    return 2;
}

if (notEmpty.Count > 0)
{
    Console.WriteLine("--force: hedef tablolar boşaltılıyor…");
    await using var truncate = new NpgsqlCommand(
        "TRUNCATE " + string.Join(", ", tables.Select(t => $"\"{t}\"")) + " RESTART IDENTITY CASCADE", pg);
    await truncate.ExecuteNonQueryAsync();
}

// ── Kopyalama ──
long total = 0;
var report = new List<(string Table, int Source, int Copied)>();

foreach (var table in tables)
{
    var columns = await ReadColumnsAsync(pg, table);
    var sourceColumns = await ReadSqlServerColumnsAsync(ms, table);
    var shared = columns.Where(sourceColumns.Contains).ToList();

    if (shared.Count == 0)
    {
        Console.WriteLine($"  {table,-34} atlandı (kaynakta yok)");
        continue;
    }

    var missing = columns.Except(sourceColumns).ToList();
    if (missing.Count > 0)
        Console.WriteLine($"  {table,-34} UYARI: kaynakta olmayan kolon(lar): {string.Join(", ", missing)}");

    var rows = new List<object?[]>();
    await using (var read = new SqlCommand(
        $"SELECT {string.Join(", ", shared.Select(c => $"[{c}]"))} FROM [{table}]", ms))
    await using (var reader = await read.ExecuteReaderAsync())
    {
        while (await reader.ReadAsync())
        {
            var values = new object?[shared.Count];
            for (var i = 0; i < shared.Count; i++)
            {
                var value = reader.IsDBNull(i) ? null : reader.GetValue(i);

                // datetime2 → timestamptz: Kind işaretlenmezse Npgsql reddeder.
                if (value is DateTime dt)
                    value = DateTime.SpecifyKind(dt, DateTimeKind.Utc);

                values[i] = value;
            }
            rows.Add(values);
        }
    }

    if (rows.Count > 0)
    {
        // COPY ikili biçim: 2.600 satır için de, büyürse de en hızlı yol.
        await using var writer = await pg.BeginBinaryImportAsync(
            $"COPY \"{table}\" ({string.Join(", ", shared.Select(c => $"\"{c}\""))}) FROM STDIN (FORMAT BINARY)");

        foreach (var row in rows)
        {
            await writer.StartRowAsync();
            foreach (var value in row)
            {
                if (value is null) await writer.WriteNullAsync();
                else await writer.WriteAsync(value);
            }
        }

        await writer.CompleteAsync();
    }

    total += rows.Count;
    report.Add((table, rows.Count, rows.Count));
    Console.WriteLine($"  {table,-34} {rows.Count,6} satır");
}

// ── Kimlik sayaçları ──
// Açık kimlikle yazdığımız için sequence olduğu yerde kaldı; sıfırlanmazsa
// ilk yeni kayıt "duplicate key" hatası verir.
Console.WriteLine("\nKimlik sayaçları güncelleniyor…");
await using (var fix = new NpgsqlCommand(@"
    DO $$
    DECLARE r RECORD; seq TEXT; maxid BIGINT;
    BEGIN
      FOR r IN
        SELECT c.table_name, c.column_name
        FROM information_schema.columns c
        JOIN information_schema.tables t
          ON t.table_name = c.table_name AND t.table_schema = c.table_schema
        WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
          AND c.is_identity = 'YES'
      LOOP
        seq := pg_get_serial_sequence(format('public.%I', r.table_name), r.column_name);
        IF seq IS NOT NULL THEN
          EXECUTE format('SELECT COALESCE(MAX(%I),0) FROM public.%I', r.column_name, r.table_name) INTO maxid;
          PERFORM setval(seq, GREATEST(maxid, 1), maxid > 0);
        END IF;
      END LOOP;
    END $$;", pg))
{
    await fix.ExecuteNonQueryAsync();
}

// ── Doğrulama: kaynak ve hedef satır sayıları ──
Console.WriteLine("\nDoğrulama (kaynak → hedef):");
var mismatch = 0;
foreach (var (table, _, _) in report)
{
    await using var srcCmd = new SqlCommand($"SELECT COUNT(*) FROM [{table}]", ms);
    var src = Convert.ToInt64(await srcCmd.ExecuteScalarAsync());

    await using var dstCmd = new NpgsqlCommand($"SELECT COUNT(*) FROM \"{table}\"", pg);
    var dst = Convert.ToInt64(await dstCmd.ExecuteScalarAsync());

    if (src != dst)
    {
        Console.Error.WriteLine($"  UYUŞMAZLIK {table}: {src} → {dst}");
        mismatch++;
    }
}

Console.WriteLine(mismatch == 0
    ? $"\nTamam: {total} satır taşındı, tüm tablolar eşleşti."
    : $"\nBİTTİ AMA {mismatch} tabloda uyuşmazlık var.");

return mismatch == 0 ? 0 : 3;

// ─────────────────────────── yardımcılar ───────────────────────────

/// <summary>
/// Tabloları yabancı anahtar bağımlılığına göre sıralar (ebeveyn önce).
/// Kendine referans veren tablolar (ör. MenuItem.ParentId) döngü saymaz;
/// satırlar tek tabloda olduğu için sıra yeterlidir.
/// </summary>
static async Task<List<string>> ReadTableOrderAsync(NpgsqlConnection pg)
{
    var tables = new List<string>();
    await using (var cmd = new NpgsqlCommand(@"
        SELECT table_name FROM information_schema.tables
        WHERE table_schema='public' AND table_type='BASE TABLE'
          AND table_name <> '__EFMigrationsHistory'
        ORDER BY table_name", pg))
    await using (var reader = await cmd.ExecuteReaderAsync())
        while (await reader.ReadAsync()) tables.Add(reader.GetString(0));

    var deps = tables.ToDictionary(t => t, _ => new HashSet<string>());
    await using (var cmd = new NpgsqlCommand(@"
        SELECT tc.table_name AS child, ccu.table_name AS parent
        FROM information_schema.table_constraints tc
        JOIN information_schema.constraint_column_usage ccu
          ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
        WHERE tc.constraint_type='FOREIGN KEY' AND tc.table_schema='public'", pg))
    await using (var reader = await cmd.ExecuteReaderAsync())
        while (await reader.ReadAsync())
        {
            var child = reader.GetString(0);
            var parent = reader.GetString(1);
            if (child != parent && deps.ContainsKey(child) && deps.ContainsKey(parent))
                deps[child].Add(parent);
        }

    var ordered = new List<string>();
    var visiting = new HashSet<string>();

    void Visit(string table)
    {
        if (ordered.Contains(table) || !visiting.Add(table)) return;
        foreach (var parent in deps[table]) Visit(parent);
        ordered.Add(table);
    }

    foreach (var table in tables) Visit(table);
    return ordered;
}

static async Task<List<string>> ReadColumnsAsync(NpgsqlConnection pg, string table)
{
    var columns = new List<string>();
    await using var cmd = new NpgsqlCommand(
        "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=@t ORDER BY ordinal_position", pg);
    cmd.Parameters.AddWithValue("t", table);
    await using var reader = await cmd.ExecuteReaderAsync();
    while (await reader.ReadAsync()) columns.Add(reader.GetString(0));
    return columns;
}

static async Task<HashSet<string>> ReadSqlServerColumnsAsync(SqlConnection ms, string table)
{
    var columns = new HashSet<string>(StringComparer.Ordinal);
    await using var cmd = new SqlCommand(
        "SELECT c.name FROM sys.columns c JOIN sys.tables t ON t.object_id=c.object_id WHERE t.name=@t", ms);
    cmd.Parameters.AddWithValue("t", table);
    await using var reader = await cmd.ExecuteReaderAsync();
    while (await reader.ReadAsync()) columns.Add(reader.GetString(0));
    return columns;
}
