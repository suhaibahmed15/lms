using LMS.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LMS.Infrastructure.Data.Configurations;

public class AIAnalysisResultConfiguration : IEntityTypeConfiguration<AIAnalysisResult>
{
    public void Configure(EntityTypeBuilder<AIAnalysisResult> builder)
    {
        builder.ToTable("AIAnalysisResults");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.ApplicationOverview)
            .IsRequired()
            .HasColumnType("nvarchar(max)");

        builder.Property(x => x.FinancialAssessment)
            .IsRequired()
            .HasColumnType("nvarchar(max)");

        builder.Property(x => x.RiskFactors)
            .IsRequired()
            .HasColumnType("nvarchar(max)");

        builder.Property(x => x.MissingInformation)
            .IsRequired()
            .HasColumnType("nvarchar(max)");

        builder.Property(x => x.Recommendations)
            .IsRequired()
            .HasColumnType("nvarchar(max)");

        builder.Property(x => x.OverallRiskLevel)
            .IsRequired()
            .HasMaxLength(50);

        builder.Property(x => x.ModelName)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(x => x.GeneratedAt)
            .IsRequired();

        builder.HasOne(x => x.LoanApplication)
            .WithMany()
            .HasForeignKey(x => x.LoanApplicationId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.AnalyzedByUser)
            .WithMany()
            .HasForeignKey(x => x.AnalyzedByUserId)
            .OnDelete(DeleteBehavior.NoAction);

        builder.HasIndex(x => x.LoanApplicationId);
        builder.HasIndex(x => x.AnalyzedByUserId);
    }
}
