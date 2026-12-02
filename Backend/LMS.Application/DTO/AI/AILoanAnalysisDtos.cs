namespace LMS.Application.DTO.AI;

public class AIAnalysisRequestDto
{
    public int LoanApplicationId { get; set; }
}

public class AIAnalysisResponseDto
{
    public int Id { get; set; }
    public int LoanApplicationId { get; set; }
    public string ApplicationNumber { get; set; } = string.Empty;
    public string ApplicantName { get; set; } = string.Empty;
    public string LoanTypeName { get; set; } = string.Empty;
    public decimal RequestedAmount { get; set; }
    public int RequestedTermMonths { get; set; }
    public string ApplicationStatus { get; set; } = string.Empty;
    public string ApplicationOverview { get; set; } = string.Empty;
    public string FinancialAssessment { get; set; } = string.Empty;
    public List<string> RiskFactors { get; set; } = new();
    public List<string> MissingInformation { get; set; } = new();
    public List<string> Recommendations { get; set; } = new();
    public string OverallRiskLevel { get; set; } = string.Empty;
    public string ModelName { get; set; } = string.Empty;
    public string? AnalyzedByName { get; set; }
    public int? TotalTokensUsed { get; set; }
    public DateTime GeneratedAt { get; set; }
}

public class LoanApplicationAIContextDto
{
    public int LoanApplicationId { get; set; }
    public string ApplicationNumber { get; set; } = string.Empty;
    public string ApplicantName { get; set; } = string.Empty;
    public string ApplicantEmail { get; set; } = string.Empty;
    public string? ApplicantPhone { get; set; }
    public string LoanTypeName { get; set; } = string.Empty;
    public decimal InterestRate { get; set; }
    public decimal ProductMinAmount { get; set; }
    public decimal ProductMaxAmount { get; set; }
    public int ProductMinTermMonths { get; set; }
    public int ProductMaxTermMonths { get; set; }
    public bool RequiresGuarantor { get; set; }
    public decimal RequestedAmount { get; set; }
    public int RequestedTermMonths { get; set; }
    public decimal EstimatedMonthlyEmi { get; set; }
    public string? Purpose { get; set; }
    public string StatusName { get; set; } = string.Empty;
    public DateTime? SubmittedAt { get; set; }
    public string? AssignedOfficerName { get; set; }
    public int ApplicantExistingLoansCount { get; set; }
    public decimal ApplicantExistingOutstandingBalance { get; set; }
    public int DocumentsCount { get; set; }
    public List<object> Documents { get; set; } = new();
    public int GuarantorsCount { get; set; }
    public List<object> Guarantors { get; set; } = new();
}
