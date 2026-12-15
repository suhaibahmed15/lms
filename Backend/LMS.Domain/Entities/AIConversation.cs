namespace LMS.Domain.Entities;

public class AIConversation : BaseEntity
{
    public int UserId { get; set; }

    public string Title { get; set; } = "New Conversation";

    public User User { get; set; } = null!;

    public ICollection<AIChatMessage> Messages { get; set; }
        = new List<AIChatMessage>();

    public ICollection<AITokenUsageLog> TokenUsageLogs { get; set; }
        = new List<AITokenUsageLog>();
}