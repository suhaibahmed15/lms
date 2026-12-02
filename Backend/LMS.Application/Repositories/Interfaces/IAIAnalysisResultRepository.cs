using LMS.Domain.Entities;

namespace LMS.Application.Repositories.Interfaces;

public interface IAIAnalysisResultRepository
{
    Task AddAsync(AIAnalysisResult result);
    Task<List<AIAnalysisResult>> GetByLoanApplicationIdAsync(int loanApplicationId);
    Task<List<AIAnalysisResult>> GetRecentAsync(int? restrictToOfficerUserId = null, int take = 30);
    Task<AIAnalysisResult?> GetByIdAsync(int id);
    Task SaveChangesAsync();
}
