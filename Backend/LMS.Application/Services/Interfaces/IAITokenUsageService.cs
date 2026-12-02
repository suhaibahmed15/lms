using LMS.Application.DTO.AI;

namespace LMS.Application.Services.Interfaces;

public interface IAITokenUsageService
{
    Task RecordUsageAsync(
        int userId,
        string featureKey,
        string modelName,
        int inputTokens,
        int outputTokens,
        int totalTokens,
        int? conversationId = null,
        bool isSuccess = true,
        string? errorMessage = null);

    Task<AITokenUsageDashboardDto> GetDashboardAsync(int requestingUserId, AITokenUsageFilterDto filter);
}
