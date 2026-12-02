using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LMS.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class RebuildAIModule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "Summary",
                table: "AIAnalysisResults",
                newName: "RiskFactors");

            migrationBuilder.RenameColumn(
                name: "RiskLevel",
                table: "AIAnalysisResults",
                newName: "MissingInformation");

            migrationBuilder.RenameColumn(
                name: "Analysis",
                table: "AIAnalysisResults",
                newName: "FinancialAssessment");

            migrationBuilder.AddColumn<int>(
                name: "AnalyzedByUserId",
                table: "AIAnalysisResults",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ApplicationOverview",
                table: "AIAnalysisResults",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ModelName",
                table: "AIAnalysisResults",
                type: "nvarchar(150)",
                maxLength: 150,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "OverallRiskLevel",
                table: "AIAnalysisResults",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "AIConversations",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    Title = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    FeatureKey = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false, defaultValue: "LOAN_ASSISTANT"),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedBy = table.Column<int>(type: "int", nullable: true),
                    UpdatedBy = table.Column<int>(type: "int", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AIConversations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AIConversations_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AIChatMessages",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ConversationId = table.Column<int>(type: "int", nullable: false),
                    Role = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    Message = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ModelName = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedBy = table.Column<int>(type: "int", nullable: true),
                    UpdatedBy = table.Column<int>(type: "int", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AIChatMessages", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AIChatMessages_AIConversations_ConversationId",
                        column: x => x.ConversationId,
                        principalTable: "AIConversations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AITokenUsageLogs",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    FeatureKey = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    ConversationId = table.Column<int>(type: "int", nullable: true),
                    ModelName = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    InputTokens = table.Column<int>(type: "int", nullable: false),
                    OutputTokens = table.Column<int>(type: "int", nullable: false),
                    TotalTokens = table.Column<int>(type: "int", nullable: false),
                    IsSuccess = table.Column<bool>(type: "bit", nullable: false),
                    ErrorMessage = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedBy = table.Column<int>(type: "int", nullable: true),
                    UpdatedBy = table.Column<int>(type: "int", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AITokenUsageLogs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AITokenUsageLogs_AIConversations_ConversationId",
                        column: x => x.ConversationId,
                        principalTable: "AIConversations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_AITokenUsageLogs_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateIndex(
                name: "IX_AIAnalysisResults_AnalyzedByUserId",
                table: "AIAnalysisResults",
                column: "AnalyzedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_AIChatMessages_ConversationId_CreatedAt",
                table: "AIChatMessages",
                columns: new[] { "ConversationId", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_AIConversations_UpdatedAt",
                table: "AIConversations",
                column: "UpdatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_AIConversations_UserId_IsDeleted",
                table: "AIConversations",
                columns: new[] { "UserId", "IsDeleted" });

            migrationBuilder.CreateIndex(
                name: "IX_AITokenUsageLogs_ConversationId",
                table: "AITokenUsageLogs",
                column: "ConversationId");

            migrationBuilder.CreateIndex(
                name: "IX_AITokenUsageLogs_CreatedAt",
                table: "AITokenUsageLogs",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_AITokenUsageLogs_FeatureKey",
                table: "AITokenUsageLogs",
                column: "FeatureKey");

            migrationBuilder.CreateIndex(
                name: "IX_AITokenUsageLogs_UserId",
                table: "AITokenUsageLogs",
                column: "UserId");

            migrationBuilder.AddForeignKey(
                name: "FK_AIAnalysisResults_Users_AnalyzedByUserId",
                table: "AIAnalysisResults",
                column: "AnalyzedByUserId",
                principalTable: "Users",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_AIAnalysisResults_Users_AnalyzedByUserId",
                table: "AIAnalysisResults");

            migrationBuilder.DropTable(
                name: "AIChatMessages");

            migrationBuilder.DropTable(
                name: "AITokenUsageLogs");

            migrationBuilder.DropTable(
                name: "AIConversations");

            migrationBuilder.DropIndex(
                name: "IX_AIAnalysisResults_AnalyzedByUserId",
                table: "AIAnalysisResults");

            migrationBuilder.DropColumn(
                name: "AnalyzedByUserId",
                table: "AIAnalysisResults");

            migrationBuilder.DropColumn(
                name: "ApplicationOverview",
                table: "AIAnalysisResults");

            migrationBuilder.DropColumn(
                name: "ModelName",
                table: "AIAnalysisResults");

            migrationBuilder.DropColumn(
                name: "OverallRiskLevel",
                table: "AIAnalysisResults");

            migrationBuilder.RenameColumn(
                name: "RiskFactors",
                table: "AIAnalysisResults",
                newName: "Summary");

            migrationBuilder.RenameColumn(
                name: "MissingInformation",
                table: "AIAnalysisResults",
                newName: "RiskLevel");

            migrationBuilder.RenameColumn(
                name: "FinancialAssessment",
                table: "AIAnalysisResults",
                newName: "Analysis");
        }
    }
}
