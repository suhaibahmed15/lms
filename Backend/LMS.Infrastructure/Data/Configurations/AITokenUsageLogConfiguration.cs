using LMS.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LMS.Infrastructure.Data.Configurations;

public class AITokenUsageLogConfiguration : IEntityTypeConfiguration<AITokenUsageLog>
{
    public void Configure(EntityTypeBuilder<AITokenUsageLog> builder)
    {
        builder.ToTable("AITokenUsageLogs");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.FeatureKey)
            .IsRequired()
            .HasMaxLength(50);

        builder.Property(x => x.ModelName)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(x => x.ErrorMessage)
            .HasMaxLength(500);

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.NoAction);

        builder.HasOne(x => x.Conversation)
            .WithMany(c => c.TokenUsageLogs)
            .HasForeignKey(x => x.ConversationId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(x => x.UserId);
        builder.HasIndex(x => x.FeatureKey);
        builder.HasIndex(x => x.CreatedAt);
    }
}
