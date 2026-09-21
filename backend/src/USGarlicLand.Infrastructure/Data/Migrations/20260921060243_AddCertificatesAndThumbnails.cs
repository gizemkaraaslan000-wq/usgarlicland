using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace USGarlicLand.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddCertificatesAndThumbnails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ThumbnailHeight",
                table: "MediaAssets",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ThumbnailStoragePath",
                table: "MediaAssets",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ThumbnailWidth",
                table: "MediaAssets",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "DocumentMediaAssetId",
                table: "CompanyCertificates",
                type: "int",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_CompanyCertificates_DocumentMediaAssetId",
                table: "CompanyCertificates",
                column: "DocumentMediaAssetId");

            migrationBuilder.CreateIndex(
                name: "IX_CompanyCertificates_IsActive_SortOrder",
                table: "CompanyCertificates",
                columns: new[] { "IsActive", "SortOrder" });

            migrationBuilder.AddForeignKey(
                name: "FK_CompanyCertificates_MediaAssets_DocumentMediaAssetId",
                table: "CompanyCertificates",
                column: "DocumentMediaAssetId",
                principalTable: "MediaAssets",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_CompanyCertificates_MediaAssets_DocumentMediaAssetId",
                table: "CompanyCertificates");

            migrationBuilder.DropIndex(
                name: "IX_CompanyCertificates_DocumentMediaAssetId",
                table: "CompanyCertificates");

            migrationBuilder.DropIndex(
                name: "IX_CompanyCertificates_IsActive_SortOrder",
                table: "CompanyCertificates");

            migrationBuilder.DropColumn(
                name: "ThumbnailHeight",
                table: "MediaAssets");

            migrationBuilder.DropColumn(
                name: "ThumbnailStoragePath",
                table: "MediaAssets");

            migrationBuilder.DropColumn(
                name: "ThumbnailWidth",
                table: "MediaAssets");

            migrationBuilder.DropColumn(
                name: "DocumentMediaAssetId",
                table: "CompanyCertificates");
        }
    }
}
