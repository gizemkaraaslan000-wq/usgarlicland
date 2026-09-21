using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace USGarlicLand.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddPageHeaderSettings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PageHeaderSettings",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Key = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    BackgroundKind = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    BackgroundColor = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    BackgroundMediaAssetId = table.Column<int>(type: "int", nullable: true),
                    TextTone = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    Border = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    HasShadow = table.Column<bool>(type: "bit", nullable: false),
                    IsFullWidth = table.Column<bool>(type: "bit", nullable: false),
                    PaddingY = table.Column<int>(type: "int", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedByUserId = table.Column<int>(type: "int", nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    UpdatedByUserId = table.Column<int>(type: "int", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PageHeaderSettings", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PageHeaderSettings_MediaAssets_BackgroundMediaAssetId",
                        column: x => x.BackgroundMediaAssetId,
                        principalTable: "MediaAssets",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_PageHeaderSettings_BackgroundMediaAssetId",
                table: "PageHeaderSettings",
                column: "BackgroundMediaAssetId");

            migrationBuilder.CreateIndex(
                name: "IX_PageHeaderSettings_Key",
                table: "PageHeaderSettings",
                column: "Key",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PageHeaderSettings");
        }
    }
}
