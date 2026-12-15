
namespace LMS.Application.DTO.AIDocuments;

public class AIChatResponseDto
{
    public int ConversationId { get; set; }

    public string Answer { get; set; } = string.Empty;

    public List<AIChatSourceDto> Sources { get; set; } = new();
}

public class AIChatSourceDto
{
    public int DocumentId { get; set; }

    public int ChunkIndex { get; set; }

    public string Title { get; set; } = string.Empty;

    public string OriginalFileName { get; set; } = string.Empty;

    public double Score { get; set; }
}
