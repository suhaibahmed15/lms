namespace LMS.Domain.Entities;

/// <summary>
/// Configurable late-payment and overdue penalty policy.
/// </summary>
public class LatePaymentPolicy : BaseEntity
{
    public string PolicyName { get; set; } = string.Empty;
    public int GracePeriodDays { get; set; } = 7;
    public decimal InitialPenaltyPercentage { get; set; } = 2.00m;
    public decimal MonthlyPenaltyPercentage { get; set; } = 0.50m;
    public string InitialPenaltyFrequency { get; set; } = "OncePerInstallment";
    public string MonthlyPenaltyFrequency { get; set; } = "OncePerOverdueMonth";
    public bool IsCompounding { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime EffectiveFrom { get; set; }
    public DateTime? EffectiveTo { get; set; }

    public ICollection<LoanPenaltyTransaction> PenaltyTransactions { get; set; } = new List<LoanPenaltyTransaction>();
}
