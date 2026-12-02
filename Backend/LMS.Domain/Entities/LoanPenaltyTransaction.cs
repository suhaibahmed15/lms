namespace LMS.Domain.Entities;

/// <summary>
/// Immutable financial transaction representing an initial or monthly overdue penalty on an installment.
/// </summary>
public class LoanPenaltyTransaction : BaseEntity
{
    public int LoanId { get; set; }
    public int RepaymentScheduleId { get; set; }
    public int PolicyId { get; set; }
    public string PenaltyType { get; set; } = string.Empty; // Initial / Monthly
    public decimal PenaltyRate { get; set; }
    public decimal CalculationBaseAmount { get; set; }
    public decimal PenaltyAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public string BillingPeriod { get; set; } = string.Empty; // INITIAL / MONTH_1 / MONTH_2 ...
    public DateTime AppliedDate { get; set; }
    public bool IsPaid { get; set; }
    public bool IsWaived { get; set; }
    public int? WaivedBy { get; set; }
    public DateTime? WaivedAt { get; set; }
    public string? WaiverReason { get; set; }

    public Loan Loan { get; set; } = null!;
    public RepaymentSchedule RepaymentSchedule { get; set; } = null!;
    public LatePaymentPolicy Policy { get; set; } = null!;
    public User? WaivedByUser { get; set; }
}
