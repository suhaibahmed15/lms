using LMS.Application.DTO.AI;

namespace LMS.Application.Services.Interfaces;

public interface IAILoanAnalysisService
{
    Task<AIAnalysisResponseDto> AnalyzeLoanApplicationAsync(int userId, int loanApplicationId);
    Task<List<AIAnalysisResponseDto>> GetHistoryByApplicationAsync(int userId, int loanApplicationId);
    Task<List<AIAnalysisResponseDto>> GetAccessibleAnalysesAsync(int userId);
}
