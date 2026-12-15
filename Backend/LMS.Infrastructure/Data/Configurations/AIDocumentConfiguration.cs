
using LMS.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LMS.Infrastructure.Data.Configurations;

public class AIDocumentConfiguration : IEntityTypeConfiguration<AIDocument>
{
    public void Configure(EntityTypeBuilder<AIDocument> builder)
    {
        builder.ToTable("AIDocuments");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Title)
            .IsRequired()
            .HasMaxLength(200);

        builder.Property(x => x.OriginalFileName)
            .IsRequired()
            .HasMaxLength(255);

        builder.Property(x => x.StoredFileName)
            .IsRequired()
            .HasMaxLength(255);

        builder.Property(x => x.StorageKey)
            .IsRequired()
            .HasMaxLength(500);

        builder.Property(x => x.FileExtension)
            .IsRequired()
            .HasMaxLength(10);

        builder.Property(x => x.ContentType)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(x => x.FileSizeBytes)
            .IsRequired();

        builder.Property(x => x.Sha256Hash)
            .IsRequired()
            .HasMaxLength(64);

        builder.Property(x => x.Status)
            .IsRequired()
            .HasMaxLength(30)
            .HasDefaultValue("PENDING");

        builder.Property(x => x.ErrorMessage)
            .HasMaxLength(2000);

        builder.Property(x => x.ChunkCount)
            .HasDefaultValue(0);

        builder.Property(x => x.AccessScope)
            .IsRequired()
            .HasMaxLength(30)
            .HasDefaultValue("STAFF");

        builder.HasOne(x => x.UploadedByUser)
            .WithMany()
            .HasForeignKey(x => x.UploadedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => x.UploadedByUserId);

        builder.HasIndex(x => x.Status);

        builder.HasIndex(x => x.AccessScope);

        builder.HasIndex(x => x.Sha256Hash);

        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}
