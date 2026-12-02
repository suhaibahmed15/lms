namespace LMS.Application.DTO.AI;

public class CreateConversationDto
{
    public string? Title { get; set; }
}

public class RenameConversationDto
{
    public string Title { get; set; } = string.Empty;
}

public class ConversationDto
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string FeatureKey { get; set; } = "LOAN_ASSISTANT";
    public int MessageCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public class ChatMessageDto
{
    public int Id { get; set; }
    public int ConversationId { get; set; }
    public string Role { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string? ModelName { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class SendAssistantMessageDto
{
    public int? ConversationId { get; set; }
    public string Question { get; set; } = string.Empty;
}

public class AssistantReplyResponseDto
{
    public int ConversationId { get; set; }
    public string ConversationTitle { get; set; } = string.Empty;
    public ChatMessageDto UserMessage { get; set; } = new();
    public ChatMessageDto AssistantMessage { get; set; } = new();
    public List<string> KeyMetricsCited { get; set; } = new();
    public List<string> SuggestedFollowUps { get; set; } = new();
    public string DataScope { get; set; } = string.Empty;
    public int ContextMessagesSentCount { get; set; }
    public int? TotalTokensUsed { get; set; }
}

public class LmsAssistantDatabaseContextDto
{
    public string EmployeeName { get; set; } = string.Empty;
    public string EmployeeRole { get; set; } = string.Empty;
    public string DataScope { get; set; } = string.Empty;
    public DateTime QueriedAtUtc { get; set; }

    public int TotalApplications { get; set; }
    public int UnassignedApplications { get; set; }
    public Dictionary<string, int> ApplicationsByStatus { get; set; } = new();

    public int TotalLoans { get; set; }
    public int ActiveLoansCount { get; set; }
    public int ClosedLoansCount { get; set; }
    public decimal TotalPrincipalDisbursed { get; set; }
    public decimal TotalPayableAmount { get; set; }
    public decimal TotalOutstandingBalance { get; set; }
    public int LoansDisbursedThisMonthCount { get; set; }
    public decimal LoansDisbursedThisMonthAmount { get; set; }

    public int TotalRepaymentsCount { get; set; }
    public decimal TotalCollectedAmount { get; set; }
    public decimal RepaymentsCollectedThisMonthAmount { get; set; }
    public int PendingVerificationRepaymentsCount { get; set; }
    public decimal PendingVerificationRepaymentsAmount { get; set; }

    public int OverdueInstallmentsCount { get; set; }
    public decimal OverdueInstallmentsAmount { get; set; }
    public decimal TotalPenaltiesGeneratedAmount { get; set; }
    public decimal TotalOutstandingPenaltiesAmount { get; set; }
    public int PendingDocumentsCount { get; set; }
    public int PendingGuarantorsCount { get; set; }

    public List<object> LoanProducts { get; set; } = new();
    public List<object> LatePaymentPolicies { get; set; } = new();
    public List<object> OfficerWorkloads { get; set; } = new();
    public List<object> MatchedApplications { get; set; } = new();
    public List<object> MatchedLoans { get; set; } = new();
    public List<object> OverdueInstallments { get; set; } = new();
    public List<object> PendingRepayments { get; set; } = new();
    public List<object> RecentPenaltyTransactions { get; set; } = new();
}
