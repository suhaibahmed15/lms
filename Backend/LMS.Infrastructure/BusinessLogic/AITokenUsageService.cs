using LMS.Application.DTO.AI;
using LMS.Application.Repositories.Interfaces;
using LMS.Application.Services.Interfaces;
using LMS.Domain.Entities;

namespace LMS.Infrastructure.BusinessLogic;

public class AITokenUsageService : IAITokenUsageService
{
    private readonly IAITokenUsageRepository _tokenUsageRepository;
    private readonly IReportRepository _reportRepository;

    public AITokenUsageService(
        IAITokenUsageRepository tokenUsageRepository,
        IReportRepository reportRepository)
    {
        _tokenUsageRepository = tokenUsageRepository;
        _reportRepository = reportRepository;
    }

    public async Task RecordUsageAsync(
        int userId,
        string featureKey,
        string modelName,
        int inputTokens,
        int outputTokens,
        int totalTokens,
        int? conversationId = null,
        bool isSuccess = true,
        string? errorMessage = null)
    {
        var log = new AITokenUsageLog
        {
            UserId = userId,
            FeatureKey = featureKey.Trim().ToUpperInvariant(),
            ConversationId = conversationId,
            ModelName = modelName,
            InputTokens = inputTokens,
            OutputTokens = outputTokens,
            TotalTokens = totalTokens,
            IsSuccess = isSuccess,
            ErrorMessage = errorMessage,
            CreatedAt = DateTime.UtcNow,
            CreatedBy = userId
        };

        await _tokenUsageRepository.AddAsync(log);
    }

    public async Task<AITokenUsageDashboardDto> GetDashboardAsync(
        int requestingUserId,
        AITokenUsageFilterDto filter)
    {
        var user = await _reportRepository.GetUserWithRoleAsync(requestingUserId);
        if (user == null || !string.Equals(user.Role.Key, "ADMIN", StringComparison.OrdinalIgnoreCase))
            throw new UnauthorizedAccessException("AI Token Usage auditing is restricted to System Administrators.");

        return await _tokenUsageRepository.GetUsageDashboardAsync(filter ?? new AITokenUsageFilterDto());
    }
}
