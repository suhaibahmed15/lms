using LMS.Application.DTO.AI;

namespace LMS.Application.Repositories.Interfaces;

public interface ILmsAIDataRepository
{
    Task<LoanApplicationAIContextDto> GetLoanApplicationContextForAnalysisAsync(
        int requestingUserId,
        int loanApplicationId);

    Task<ReportDataSnapshotDto> GetRoleScopedReportDataAsync(
        int requestingUserId,
        string reportType,
        DateTime? fromDate = null,
        DateTime? toDate = null,
        string? statusKey = null,
        string? search = null);

    Task<LmsAssistantDatabaseContextDto> QueryRoleScopedLmsDataForAssistantAsync(
        int requestingUserId,
        string question);
}
