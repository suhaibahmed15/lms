using LMS.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LMS.Infrastructure.Data.Configurations;

public class LatePaymentPolicyConfiguration : IEntityTypeConfiguration<LatePaymentPolicy>
{
    public void Configure(EntityTypeBuilder<LatePaymentPolicy> builder)
    {
        builder.ToTable("LatePaymentPolicies");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.PolicyName)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(x => x.GracePeriodDays)
            .HasDefaultValue(7);

        builder.Property(x => x.InitialPenaltyPercentage)
            .HasColumnType("decimal(18,2)")
            .HasDefaultValue(2.00m);

        builder.Property(x => x.MonthlyPenaltyPercentage)
            .HasColumnType("decimal(18,2)")
            .HasDefaultValue(0.50m);

        builder.Property(x => x.InitialPenaltyFrequency)
            .IsRequired()
            .HasMaxLength(50)
            .HasDefaultValue("OncePerInstallment");

        builder.Property(x => x.MonthlyPenaltyFrequency)
            .IsRequired()
            .HasMaxLength(50)
            .HasDefaultValue("OncePerOverdueMonth");

        builder.Property(x => x.IsCompounding)
            .HasDefaultValue(false);

        builder.Property(x => x.IsActive)
            .HasDefaultValue(true);

        builder.Property(x => x.EffectiveFrom)
            .IsRequired();

        builder.Property(x => x.CreatedAt)
            .IsRequired();

        builder.Property(x => x.IsDeleted)
            .HasDefaultValue(false);

        builder.HasIndex(x => new { x.IsActive, x.EffectiveFrom, x.EffectiveTo })
            .HasFilter("[IsDeleted] = 0");

        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}
