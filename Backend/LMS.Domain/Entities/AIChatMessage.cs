namespace LMS.Domain.Entities;

public class AIChatMessage : BaseEntity
{
    public int ConversationId { get; set; }
    public string Role { get; set; } = "User"; // "User" or "Assistant"
    public string Message { get; set; } = string.Empty;
    public string? ModelName { get; set; }

    public AIConversation Conversation { get; set; } = null!;
}
