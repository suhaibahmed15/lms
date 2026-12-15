using LMS.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LMS.Infrastructure.Data.Configurations;

public class AITokenUsageLogConfiguration
    : IEntityTypeConfiguration<AITokenUsageLog>
{
    public void Configure(EntityTypeBuilder<AITokenUsageLog> builder)
    {
        builder.ToTable("AITokenUsageLogs");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Model)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(x => x.PromptTokens)
            .HasDefaultValue(0);

        builder.Property(x => x.CompletionTokens)
            .HasDefaultValue(0);

        builder.Property(x => x.TotalTokens)
            .HasDefaultValue(0);

        builder.HasOne(x => x.User)
            .WithMany(x => x.AITokenUsageLogs)
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Conversation)
            .WithMany(x => x.TokenUsageLogs)
            .HasForeignKey(x => x.ConversationId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(x => x.UserId);

        builder.HasIndex(x => x.ConversationId);

        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}