namespace LMS.Domain.Entities;

public class AIMessageSource : BaseEntity
{
    public int MessageId { get; set; }

    // Example: LoanApplication, Loan, RepaymentSchedule
    public string SourceType { get; set; } = string.Empty;

    public int SourceRecordId { get; set; }

    public string SourceTitle { get; set; } = string.Empty;

    public string? Description { get; set; }

    public AIChatMessage Message { get; set; } = null!;
}