namespace LMS.Domain.Entities;

public class KnowledgeDocument : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty; // e.g., "Eligibility", "Documentation", "Repayment", "Guarantor", "Policy", "Product"
    public string Content { get; set; } = string.Empty;
    public string Keywords { get; set; } = string.Empty; // Comma-separated search keywords for hybrid BM25 / token matching
    public string SourceReference { get; set; } = string.Empty; // e.g., "LMS Credit & Underwriting Policy v2.4 - Section 3.2"
    public bool IsActive { get; set; } = true;
}
