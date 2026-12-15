namespace LMS.Domain.Entities;

public class AIChatMessage : BaseEntity
{
    public int ConversationId { get; set; }

    // Allowed values: User, Assistant
    public string Role { get; set; } = string.Empty;

    public string Content { get; set; } = string.Empty;

    public AIConversation Conversation { get; set; } = null!;

    public ICollection<AIMessageSource> Sources { get; set; }
        = new List<AIMessageSource>();
}