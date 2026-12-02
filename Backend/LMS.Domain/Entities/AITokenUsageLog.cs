namespace LMS.Domain.Entities;

public class AITokenUsageLog : BaseEntity
{
    public int UserId { get; set; }
    public string FeatureKey { get; set; } = string.Empty; // LOAN_ANALYSIS | REPORT_SUMMARY | LOAN_ASSISTANT
    public int? ConversationId { get; set; }
    public string ModelName { get; set; } = string.Empty;
    public int InputTokens { get; set; }
    public int OutputTokens { get; set; }
    public int TotalTokens { get; set; }
    public bool IsSuccess { get; set; } = true;
    public string? ErrorMessage { get; set; }

    public User User { get; set; } = null!;
    public AIConversation? Conversation { get; set; }
}
