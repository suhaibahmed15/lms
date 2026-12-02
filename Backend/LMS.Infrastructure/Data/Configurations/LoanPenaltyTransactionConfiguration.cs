using LMS.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LMS.Infrastructure.Data.Configurations;

public class LoanPenaltyTransactionConfiguration : IEntityTypeConfiguration<LoanPenaltyTransaction>
{
    public void Configure(EntityTypeBuilder<LoanPenaltyTransaction> builder)
    {
        builder.ToTable("LoanPenaltyTransactions");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.PenaltyType)
            .IsRequired()
            .HasMaxLength(20);

        builder.Property(x => x.PenaltyRate)
            .HasColumnType("decimal(18,2)");

        builder.Property(x => x.CalculationBaseAmount)
            .HasColumnType("decimal(18,2)");

        builder.Property(x => x.PenaltyAmount)
            .HasColumnType("decimal(18,2)");

        builder.Property(x => x.PaidAmount)
            .HasColumnType("decimal(18,2)")
            .HasDefaultValue(0m);

        builder.Property(x => x.BillingPeriod)
            .IsRequired()
            .HasMaxLength(50);

        builder.Property(x => x.AppliedDate)
            .IsRequired();

        builder.Property(x => x.IsPaid)
            .HasDefaultValue(false);

        builder.Property(x => x.IsWaived)
            .HasDefaultValue(false);

        builder.Property(x => x.WaiverReason)
            .HasMaxLength(500);

        builder.Property(x => x.CreatedAt)
            .IsRequired();

        builder.Property(x => x.IsDeleted)
            .HasDefaultValue(false);

        builder.HasOne(x => x.Loan)
            .WithMany(l => l.PenaltyTransactions)
            .HasForeignKey(x => x.LoanId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.RepaymentSchedule)
            .WithMany(rs => rs.PenaltyTransactions)
            .HasForeignKey(x => x.RepaymentScheduleId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Policy)
            .WithMany(p => p.PenaltyTransactions)
            .HasForeignKey(x => x.PolicyId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.WaivedByUser)
            .WithMany(u => u.WaivedPenaltyTransactions)
            .HasForeignKey(x => x.WaivedBy)
            .OnDelete(DeleteBehavior.Restrict);

        // Database-level uniqueness guarantees:
        // 1) Never duplicate an Initial penalty per installment
        builder.HasIndex(x => x.RepaymentScheduleId)
            .IsUnique()
            .HasFilter("[PenaltyType] = 'Initial' AND [IsDeleted] = 0")
            .HasDatabaseName("UX_LoanPenaltyTransactions_Schedule_Initial");

        // 2) Never duplicate a penalty for the same installment, type, and billing period
        builder.HasIndex(x => new { x.RepaymentScheduleId, x.PenaltyType, x.BillingPeriod })
            .IsUnique()
            .HasFilter("[IsDeleted] = 0")
            .HasDatabaseName("UX_LoanPenaltyTransactions_Schedule_Type_Period");

        builder.HasIndex(x => new { x.LoanId, x.IsDeleted });
        builder.HasIndex(x => new { x.RepaymentScheduleId, x.IsPaid, x.IsWaived, x.IsDeleted });

        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}
