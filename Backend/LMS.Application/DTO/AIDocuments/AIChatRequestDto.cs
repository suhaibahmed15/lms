
namespace LMS.Application.DTO.AIDocuments;

public class AIChatRequestDto
{
    public int? ConversationId { get; set; }

    public string Question { get; set; } = string.Empty;
}
