namespace LMS.Domain.Entities;

public class AITokenUsageLog : BaseEntity
{
    public int UserId { get; set; }

    public int? ConversationId { get; set; }

    public string Model { get; set; } = string.Empty;

    public int PromptTokens { get; set; }

    public int CompletionTokens { get; set; }

    public int TotalTokens { get; set; }

    public User User { get; set; } = null!;

    public AIConversation? Conversation { get; set; }
}