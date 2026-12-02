using System.ComponentModel.DataAnnotations;

namespace LMS.Application.DTO.LatePayment;

public class CreateLatePaymentPolicyDto
{
    [Required]
    [StringLength(150, MinimumLength = 3)]
    public string PolicyName { get; set; } = string.Empty;

    [Range(0, 90)]
    public int GracePeriodDays { get; set; } = 7;

    [Range(0, 100)]
    public decimal InitialPenaltyPercentage { get; set; } = 2.00m;

    [Range(0, 100)]
    public decimal MonthlyPenaltyPercentage { get; set; } = 0.50m;

    [Required]
    [StringLength(50)]
    public string InitialPenaltyFrequency { get; set; } = "OncePerInstallment";

    [Required]
    [StringLength(50)]
    public string MonthlyPenaltyFrequency { get; set; } = "OncePerOverdueMonth";

    public bool IsCompounding { get; set; } = false;
    public bool IsActive { get; set; } = true;

    [Required]
    public DateTime EffectiveFrom { get; set; }
    public DateTime? EffectiveTo { get; set; }
}

public class UpdateLatePaymentPolicyDto : CreateLatePaymentPolicyDto
{
}

public class LatePaymentPolicyResponseDto
{
    public int Id { get; set; }
    public string PolicyName { get; set; } = string.Empty;
    public int GracePeriodDays { get; set; }
    public decimal InitialPenaltyPercentage { get; set; }
    public decimal MonthlyPenaltyPercentage { get; set; }
    public string InitialPenaltyFrequency { get; set; } = string.Empty;
    public string MonthlyPenaltyFrequency { get; set; } = string.Empty;
    public bool IsCompounding { get; set; }
    public bool IsActive { get; set; }
    public DateTime EffectiveFrom { get; set; }
    public DateTime? EffectiveTo { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public class PenaltyTransactionResponseDto
{
    public int Id { get; set; }
    public int LoanId { get; set; }
    public string LoanNumber { get; set; } = string.Empty;
    public int RepaymentScheduleId { get; set; }
    public int InstallmentNumber { get; set; }
    public int CustomerUserId { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public int PolicyId { get; set; }
    public string PolicyName { get; set; } = string.Empty;
    public string PenaltyType { get; set; } = string.Empty;
    public decimal PenaltyRate { get; set; }
    public decimal CalculationBaseAmount { get; set; }
    public decimal PenaltyAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal RemainingPenaltyAmount { get; set; }
    public string BillingPeriod { get; set; } = string.Empty;
    public DateTime AppliedDate { get; set; }
    public bool IsPaid { get; set; }
    public bool IsWaived { get; set; }
    public int? WaivedBy { get; set; }
    public string? WaivedByName { get; set; }
    public DateTime? WaivedAt { get; set; }
    public string? WaiverReason { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class OverdueInstallmentResponseDto
{
    public int RepaymentScheduleId { get; set; }
    public int LoanId { get; set; }
    public string LoanNumber { get; set; } = string.Empty;
    public int BorrowerUserId { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
    public string? AssignedOfficerName { get; set; }
    public int InstallmentNumber { get; set; }
    public DateTime DueDate { get; set; }
    public int GracePeriodDays { get; set; }
    public DateTime GracePeriodExpirationDate { get; set; }
    public decimal OriginalInstallmentAmount { get; set; }
    public decimal PrincipalDue { get; set; }
    public decimal InterestDue { get; set; }
    public decimal AmountPaid { get; set; }
    public decimal RemainingInstallmentAmount { get; set; }
    public decimal InitialPenalty { get; set; }
    public decimal AdditionalMonthlyPenalties { get; set; }
    public decimal TotalPenaltyGenerated { get; set; }
    public decimal PenaltyPaid { get; set; }
    public decimal PenaltyWaived { get; set; }
    public decimal OutstandingPenalty { get; set; }
    public decimal TotalOutstandingAmount { get; set; }
    public int DaysOverdue { get; set; }
    public string PaymentStatus { get; set; } = string.Empty;
    public string StatusKey { get; set; } = string.Empty;
    public string? ApplicablePolicyName { get; set; }
}

public class InstallmentBreakdownDto
{
    public int RepaymentScheduleId { get; set; }
    public int LoanId { get; set; }
    public string LoanNumber { get; set; } = string.Empty;
    public int InstallmentNumber { get; set; }
    public DateTime DueDate { get; set; }
    public int GracePeriodDays { get; set; }
    public DateTime GracePeriodExpirationDate { get; set; }
    public decimal OriginalInstallment { get; set; }
    public decimal AmountPaid { get; set; }
    public decimal RemainingInstallment { get; set; }
    public decimal InitialLateFee { get; set; }
    public decimal AdditionalMonthlyPenalty { get; set; }
    public decimal TotalPenaltyGenerated { get; set; }
    public decimal PenaltyPaid { get; set; }
    public decimal PenaltyWaived { get; set; }
    public decimal OutstandingPenalty { get; set; }
    public decimal TotalOutstanding { get; set; }
    public int DaysOverdue { get; set; }
    public string StatusName { get; set; } = string.Empty;
    public string StatusKey { get; set; } = string.Empty;
    public List<PenaltyTransactionResponseDto> Penalties { get; set; } = new();
}

public class PenaltySummaryDto
{
    public int TotalOverdueInstallments { get; set; }
    public decimal TotalRemainingInstallmentAmount { get; set; }
    public decimal TotalInitialPenalties { get; set; }
    public decimal TotalMonthlyPenalties { get; set; }
    public decimal TotalPenaltiesGenerated { get; set; }
    public decimal TotalPenaltiesPaid { get; set; }
    public decimal TotalPenaltiesWaived { get; set; }
    public decimal TotalOutstandingPenalties { get; set; }
    public decimal TotalReceivableWithPenalties { get; set; }
}

public class WaivePenaltyDto
{
    [Required]
    [StringLength(500, MinimumLength = 3)]
    public string WaiverReason { get; set; } = string.Empty;
}

public class ProcessPenaltiesRequestDto
{
    public DateTime? AsOfDate { get; set; }
}

public class PenaltyProcessingResultDto
{
    public DateTime ProcessedDate { get; set; }
    public int InstallmentsEvaluated { get; set; }
    public int MarkedDueCount { get; set; }
    public int MarkedOverdueCount { get; set; }
    public int InitialPenaltiesCreated { get; set; }
    public int MonthlyPenaltiesCreated { get; set; }
    public decimal TotalPenaltyAmountCreated { get; set; }
    public int SkippedAlreadyProcessedOrPaid { get; set; }
}
