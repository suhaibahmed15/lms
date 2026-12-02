using LMS.Application.DTO.AI;

namespace LMS.Application.Services.Interfaces;

public interface IAIReportSummaryService
{
    Task<AIReportSummaryResponseDto> SummarizeReportAsync(int userId, AIReportSummaryRequestDto request);
}
