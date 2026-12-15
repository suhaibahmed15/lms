
namespace LMS.Application.DTO.AIDocuments;

public class AIDocumentSearchResultDto
{
    public int DocumentId { get; set; }

    public int ChunkIndex { get; set; }

    public string Text { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    public string OriginalFileName { get; set; } = string.Empty;

    public double Score { get; set; }

    public string AccessScope { get; set; } = string.Empty;
}
