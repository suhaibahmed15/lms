using LMS.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LMS.Infrastructure.Data.Configurations;

public class AIMessageSourceConfiguration
    : IEntityTypeConfiguration<AIMessageSource>
{
    public void Configure(EntityTypeBuilder<AIMessageSource> builder)
    {
        builder.ToTable("AIMessageSources");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.SourceType)
            .IsRequired()
            .HasMaxLength(50);

        builder.Property(x => x.SourceTitle)
            .IsRequired()
            .HasMaxLength(200);

        builder.Property(x => x.Description)
            .HasMaxLength(1000);

        builder.HasOne(x => x.Message)
            .WithMany(x => x.Sources)
            .HasForeignKey(x => x.MessageId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => x.MessageId);

        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}