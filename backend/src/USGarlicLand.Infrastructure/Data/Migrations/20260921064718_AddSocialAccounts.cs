using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace USGarlicLand.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddSocialAccounts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SocialAccounts",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Platform = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    Url = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    SortOrder = table.Column<int>(type: "int", nullable: false),
                    IsActive = table.Column<bool>(type: "bit", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedByUserId = table.Column<int>(type: "int", nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    UpdatedByUserId = table.Column<int>(type: "int", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SocialAccounts", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SocialAccounts_IsActive_SortOrder",
                table: "SocialAccounts",
                columns: new[] { "IsActive", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_SocialAccounts_Platform",
                table: "SocialAccounts",
                column: "Platform",
                unique: true);

            /*
             * VERİ TAŞIMA: firma ayarlarındaki Instagram kullanıcı adı yeni tabloya
             * TAM ADRES olarak geçer; eski kolon ANCAK ondan sonra düşer. Ters
             * sırada müşterinin tek sosyal hesabı sessizce kaybolurdu.
             * "@usgarlicland" → "https://www.instagram.com/usgarlicland/"
             */
            migrationBuilder.Sql("""
                INSERT INTO SocialAccounts (Platform, Url, SortOrder, IsActive, CreatedAt)
                SELECT TOP 1 N'Instagram',
                       N'https://www.instagram.com/' + REPLACE(LTRIM(RTRIM(InstagramHandle)), N'@', N'') + N'/',
                       1, 1, SYSUTCDATETIME()
                FROM CompanySettings
                WHERE InstagramHandle IS NOT NULL AND LTRIM(RTRIM(InstagramHandle)) <> N'';
                """);

            migrationBuilder.DropColumn(
                name: "InstagramHandle",
                table: "CompanySettings");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SocialAccounts");

            migrationBuilder.AddColumn<string>(
                name: "InstagramHandle",
                table: "CompanySettings",
                type: "nvarchar(80)",
                maxLength: 80,
                nullable: true);
        }
    }
}
