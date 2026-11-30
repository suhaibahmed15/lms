using LMS.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LMS.Infrastructure.Data.Configurations;

public class KnowledgeDocumentConfiguration : IEntityTypeConfiguration<KnowledgeDocument>
{
    public void Configure(EntityTypeBuilder<KnowledgeDocument> builder)
    {
        builder.ToTable("KnowledgeDocuments");

        builder.HasKey(k => k.Id);

        builder.Property(k => k.Title)
            .IsRequired()
            .HasMaxLength(250);

        builder.Property(k => k.Category)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(k => k.Content)
            .IsRequired();

        builder.Property(k => k.Keywords)
            .HasMaxLength(1000);

        builder.Property(k => k.SourceReference)
            .HasMaxLength(250);

        builder.HasIndex(k => k.Category);
        builder.HasIndex(k => k.IsActive);
        builder.HasIndex(k => k.IsDeleted);
    }
}
