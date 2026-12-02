using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LMS.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddLatePaymentPenaltySystem : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "PenaltyPaid",
                table: "Repayments",
                type: "decimal(18,2)",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.CreateTable(
                name: "LatePaymentPolicies",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    PolicyName = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    GracePeriodDays = table.Column<int>(type: "int", nullable: false, defaultValue: 7),
                    InitialPenaltyPercentage = table.Column<decimal>(type: "decimal(18,2)", nullable: false, defaultValue: 2.00m),
                    MonthlyPenaltyPercentage = table.Column<decimal>(type: "decimal(18,2)", nullable: false, defaultValue: 0.50m),
                    InitialPenaltyFrequency = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false, defaultValue: "OncePerInstallment"),
                    MonthlyPenaltyFrequency = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false, defaultValue: "OncePerOverdueMonth"),
                    IsCompounding = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    IsActive = table.Column<bool>(type: "bit", nullable: false, defaultValue: true),
                    EffectiveFrom = table.Column<DateTime>(type: "datetime2", nullable: false),
                    EffectiveTo = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedBy = table.Column<int>(type: "int", nullable: true),
                    UpdatedBy = table.Column<int>(type: "int", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false, defaultValue: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LatePaymentPolicies", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "LoanPenaltyTransactions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    LoanId = table.Column<int>(type: "int", nullable: false),
                    RepaymentScheduleId = table.Column<int>(type: "int", nullable: false),
                    PolicyId = table.Column<int>(type: "int", nullable: false),
                    PenaltyType = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    PenaltyRate = table.Column<decimal>(type: "decimal(18,2)", nullable: false),
                    CalculationBaseAmount = table.Column<decimal>(type: "decimal(18,2)", nullable: false),
                    PenaltyAmount = table.Column<decimal>(type: "decimal(18,2)", nullable: false),
                    PaidAmount = table.Column<decimal>(type: "decimal(18,2)", nullable: false, defaultValue: 0m),
                    BillingPeriod = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    AppliedDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsPaid = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    IsWaived = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    WaivedBy = table.Column<int>(type: "int", nullable: true),
                    WaivedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    WaiverReason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedBy = table.Column<int>(type: "int", nullable: true),
                    UpdatedBy = table.Column<int>(type: "int", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false, defaultValue: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LoanPenaltyTransactions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_LoanPenaltyTransactions_LatePaymentPolicies_PolicyId",
                        column: x => x.PolicyId,
                        principalTable: "LatePaymentPolicies",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_LoanPenaltyTransactions_Loans_LoanId",
                        column: x => x.LoanId,
                        principalTable: "Loans",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_LoanPenaltyTransactions_RepaymentSchedules_RepaymentScheduleId",
                        column: x => x.RepaymentScheduleId,
                        principalTable: "RepaymentSchedules",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_LoanPenaltyTransactions_Users_WaivedBy",
                        column: x => x.WaivedBy,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LatePaymentPolicies_IsActive_EffectiveFrom_EffectiveTo",
                table: "LatePaymentPolicies",
                columns: new[] { "IsActive", "EffectiveFrom", "EffectiveTo" },
                filter: "[IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "IX_LoanPenaltyTransactions_LoanId_IsDeleted",
                table: "LoanPenaltyTransactions",
                columns: new[] { "LoanId", "IsDeleted" });

            migrationBuilder.CreateIndex(
                name: "IX_LoanPenaltyTransactions_PolicyId",
                table: "LoanPenaltyTransactions",
                column: "PolicyId");

            migrationBuilder.CreateIndex(
                name: "IX_LoanPenaltyTransactions_RepaymentScheduleId_IsPaid_IsWaived_IsDeleted",
                table: "LoanPenaltyTransactions",
                columns: new[] { "RepaymentScheduleId", "IsPaid", "IsWaived", "IsDeleted" });

            migrationBuilder.CreateIndex(
                name: "IX_LoanPenaltyTransactions_WaivedBy",
                table: "LoanPenaltyTransactions",
                column: "WaivedBy");

            migrationBuilder.CreateIndex(
                name: "UX_LoanPenaltyTransactions_Schedule_Initial",
                table: "LoanPenaltyTransactions",
                column: "RepaymentScheduleId",
                unique: true,
                filter: "[PenaltyType] = 'Initial' AND [IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "UX_LoanPenaltyTransactions_Schedule_Type_Period",
                table: "LoanPenaltyTransactions",
                columns: new[] { "RepaymentScheduleId", "PenaltyType", "BillingPeriod" },
                unique: true,
                filter: "[IsDeleted] = 0");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LoanPenaltyTransactions");

            migrationBuilder.DropTable(
                name: "LatePaymentPolicies");

            migrationBuilder.DropColumn(
                name: "PenaltyPaid",
                table: "Repayments");
        }
    }
}
