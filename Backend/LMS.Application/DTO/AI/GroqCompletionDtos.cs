namespace LMS.Application.DTO.AI;

public class GroqCompletionResult
{
    public string Content { get; set; } = string.Empty;
    public string ModelName { get; set; } = string.Empty;
    public int InputTokens { get; set; }
    public int OutputTokens { get; set; }
    public int TotalTokens { get; set; }
    public bool HasUsage { get; set; }
}

public class GroqChatMessage
{
    public string Role { get; set; } = "user";
    public string Content { get; set; } = string.Empty;
}
