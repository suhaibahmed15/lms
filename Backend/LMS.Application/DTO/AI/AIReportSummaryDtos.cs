namespace LMS.Application.DTO.AI;

public class AIReportSummaryRequestDto
{
    /// <summary>
    /// Supported categories: loans, repayments, outstanding, overdue, disbursements
    /// </summary>
    public string ReportType { get; set; } = "loans";
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
    public string? StatusKey { get; set; }
    public string? Search { get; set; }
    public string? CustomFocus { get; set; }
}

public class ReportDataSnapshotDto
{
    public string ReportType { get; set; } = string.Empty;
    public string ReportCategoryTitle { get; set; } = string.Empty;
    public string DataScope { get; set; } = string.Empty;
    public int TotalRecords { get; set; }
    public string PrimaryMetricLabel { get; set; } = "Total Principal Amount";
    public decimal TotalPrimaryAmount { get; set; }
    public string SecondaryMetricLabel { get; set; } = "Total Outstanding Unpaid Balance";
    public decimal TotalSecondaryAmount { get; set; }
    public decimal AverageInterestRate { get; set; }
    public Dictionary<string, int> StatusBreakdown { get; set; } = new();
    public Dictionary<string, int> LoanTypeBreakdown { get; set; } = new();
    public List<ReportRecordSummaryRowDto> SampleRecords { get; set; } = new();
}

public class ReportRecordSummaryRowDto
{
    public string ReferenceNumber { get; set; } = string.Empty;
    public string PartyName { get; set; } = string.Empty;
    public string? LoanTypeName { get; set; }
    public decimal Amount { get; set; }
    public decimal SecondaryAmount { get; set; }
    public string SecondaryAmountMeaning { get; set; } = "Outstanding Balance";
    public decimal? InterestRate { get; set; }
    public string Status { get; set; } = string.Empty;
    public string Date { get; set; } = string.Empty;
    public int? DaysOverdue { get; set; }
}

public class AIReportSummaryResponseDto
{
    public string PromptKeyUsed { get; set; } = "REPORT_SUMMARY";
    public string ReportType { get; set; } = string.Empty;
    public string ReportCategoryTitle { get; set; } = string.Empty;
    public bool HasRecords { get; set; }
    public string ExecutiveSummary { get; set; } = string.Empty;
    public List<string> ImportantStatistics { get; set; } = new();
    public List<string> KeyObservations { get; set; } = new();
    public List<string> PotentialRisks { get; set; } = new();
    public List<string> Recommendations { get; set; } = new();
    public string ModelName { get; set; } = string.Empty;
    public int? TotalTokensUsed { get; set; }
    public ReportDataSnapshotDto DataSnapshot { get; set; } = new();
    public DateTime GeneratedAt { get; set; }
}
