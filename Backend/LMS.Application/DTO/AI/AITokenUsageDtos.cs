namespace LMS.Application.DTO.AI;

public class AITokenUsageFilterDto
{
    public int? UserId { get; set; }
    public string? FeatureKey { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
    public int Limit { get; set; } = 100;
}

public class AITokenUsageLogDto
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public string UserRole { get; set; } = string.Empty;
    public string FeatureKey { get; set; } = string.Empty;
    public int? ConversationId { get; set; }
    public string ModelName { get; set; } = string.Empty;
    public int InputTokens { get; set; }
    public int OutputTokens { get; set; }
    public int TotalTokens { get; set; }
    public bool IsSuccess { get; set; }
    public string? ErrorMessage { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class TokenUsageByUserDto
{
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public string RoleName { get; set; } = string.Empty;
    public int RequestsCount { get; set; }
    public int InputTokens { get; set; }
    public int OutputTokens { get; set; }
    public int TotalTokens { get; set; }
}

public class TokenUsageByFeatureDto
{
    public string FeatureKey { get; set; } = string.Empty;
    public int RequestsCount { get; set; }
    public int InputTokens { get; set; }
    public int OutputTokens { get; set; }
    public int TotalTokens { get; set; }
}

public class TokenUsageByDateDto
{
    public string Date { get; set; } = string.Empty;
    public int RequestsCount { get; set; }
    public int InputTokens { get; set; }
    public int OutputTokens { get; set; }
    public int TotalTokens { get; set; }
}

public class AITokenUsageDashboardDto
{
    public int TotalRequests { get; set; }
    public int TotalInputTokens { get; set; }
    public int TotalOutputTokens { get; set; }
    public int TotalTokens { get; set; }
    public List<TokenUsageByUserDto> UsageByUser { get; set; } = new();
    public List<TokenUsageByFeatureDto> UsageByFeature { get; set; } = new();
    public List<TokenUsageByDateDto> UsageByDate { get; set; } = new();
    public List<AITokenUsageLogDto> RecentLogs { get; set; } = new();
}
