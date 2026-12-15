
namespace LMS.Application.DTO.AIDocuments;

public class AIConversationResponseDto
{
    public int Id { get; set; }

    public string Title { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public DateTime? UpdatedAt { get; set; }
}

public class AIConversationDetailDto
{
    public int Id { get; set; }

    public string Title { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public List<AIConversationMessageDto> Messages { get; set; } = new();
}

public class AIConversationMessageDto
{
    public int Id { get; set; }

    public string Role { get; set; } = string.Empty;

    public string Content { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public List<AIConversationSourceDto> Sources { get; set; } = new();
}

public class AIConversationSourceDto
{
    public string SourceType { get; set; } = string.Empty;

    public int SourceRecordId { get; set; }

    public string SourceTitle { get; set; } = string.Empty;

    public string? Description { get; set; }
}
