namespace LMS.Domain.Entities;

public class AIAnalysisResult : BaseEntity
{
    public int LoanApplicationId { get; set; }
    public int? AnalyzedByUserId { get; set; }

    public string ApplicationOverview { get; set; } = string.Empty;
    public string FinancialAssessment { get; set; } = string.Empty;
    public string RiskFactors { get; set; } = "[]";
    public string MissingInformation { get; set; } = "[]";
    public string Recommendations { get; set; } = "[]";
    public string OverallRiskLevel { get; set; } = string.Empty;
    public string ModelName { get; set; } = string.Empty;
    public DateTime GeneratedAt { get; set; }

    public LoanApplication LoanApplication { get; set; } = null!;
    public User? AnalyzedByUser { get; set; }
}
