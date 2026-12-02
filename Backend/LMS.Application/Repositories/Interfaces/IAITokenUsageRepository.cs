using LMS.Application.DTO.AI;
using LMS.Domain.Entities;

namespace LMS.Application.Repositories.Interfaces;

public interface IAITokenUsageRepository
{
    Task AddAsync(AITokenUsageLog log);
    Task<AITokenUsageDashboardDto> GetUsageDashboardAsync(AITokenUsageFilterDto filter);
}
