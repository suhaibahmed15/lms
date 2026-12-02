using LMS.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LMS.Infrastructure.Data.Configurations;

public class AIPromptConfiguration : IEntityTypeConfiguration<AIPrompt>
{
    public void Configure(EntityTypeBuilder<AIPrompt> builder)
    {
        builder.ToTable("AIPrompts");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.PromptName)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(x => x.PromptKey)
            .IsRequired()
            .HasMaxLength(100);

        builder.HasIndex(x => x.PromptKey)
            .IsUnique();

        builder.Property(x => x.PromptText)
            .IsRequired()
            .HasColumnType("nvarchar(max)");

        builder.Property(x => x.Description)
            .HasMaxLength(500);

        builder.Property(x => x.IsActive)
            .IsRequired()
            .HasDefaultValue(true);
    }
}
