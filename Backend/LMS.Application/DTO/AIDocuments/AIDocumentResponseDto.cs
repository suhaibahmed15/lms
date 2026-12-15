
namespace LMS.Application.DTO.AIDocuments;

public class AIDocumentResponseDto
{
    public int Id { get; set; }

    public string Title { get; set; } = string.Empty;

    public string OriginalFileName { get; set; } = string.Empty;

    public string FileExtension { get; set; } = string.Empty;

    public string ContentType { get; set; } = string.Empty;

    public long FileSizeBytes { get; set; }

    public string Status { get; set; } = string.Empty;

    public string AccessScope { get; set; } = string.Empty;

    public int ChunkCount { get; set; }

    public int UploadedByUserId { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime? ProcessedAt { get; set; }

    public string? ErrorMessage { get; set; }
}
