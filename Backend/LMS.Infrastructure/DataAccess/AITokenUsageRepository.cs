using LMS.Application.DTO.AI;
using LMS.Application.Repositories.Interfaces;
using LMS.Domain.Entities;
using LMS.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LMS.Infrastructure.DataAccess;

public class AITokenUsageRepository : IAITokenUsageRepository
{
    private readonly ApplicationDbContext _context;

    public AITokenUsageRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task AddAsync(AITokenUsageLog log)
    {
        await _context.AITokenUsageLogs.AddAsync(log);
        await _context.SaveChangesAsync();
    }

    public async Task<AITokenUsageDashboardDto> GetUsageDashboardAsync(AITokenUsageFilterDto filter)
    {
        var query = _context.AITokenUsageLogs
            .AsNoTracking()
            .Include(l => l.User)
                .ThenInclude(u => u.Role)
            .Where(l => !l.IsDeleted && l.IsSuccess);

        if (filter.UserId.HasValue)
            query = query.Where(l => l.UserId == filter.UserId.Value);

        if (!string.IsNullOrWhiteSpace(filter.FeatureKey))
        {
            var fk = filter.FeatureKey.Trim().ToUpperInvariant();
            query = query.Where(l => l.FeatureKey == fk);
        }

        if (filter.FromDate.HasValue)
            query = query.Where(l => l.CreatedAt >= filter.FromDate.Value.Date);

        if (filter.ToDate.HasValue)
        {
            var end = filter.ToDate.Value.Date.AddDays(1);
            query = query.Where(l => l.CreatedAt < end);
        }

        var logs = await query
            .OrderByDescending(l => l.CreatedAt)
            .ToListAsync();

        var dashboard = new AITokenUsageDashboardDto
        {
            TotalRequests = logs.Count,
            TotalInputTokens = logs.Sum(l => l.InputTokens),
            TotalOutputTokens = logs.Sum(l => l.OutputTokens),
            TotalTokens = logs.Sum(l => l.TotalTokens),
            UsageByUser = logs
                .GroupBy(l => new
                {
                    l.UserId,
                    UserName = l.User?.FullName ?? $"User #{l.UserId}",
                    RoleName = l.User?.Role?.Name ?? "Unknown"
                })
                .Select(g => new TokenUsageByUserDto
                {
                    UserId = g.Key.UserId,
                    UserName = g.Key.UserName,
                    RoleName = g.Key.RoleName,
                    RequestsCount = g.Count(),
                    InputTokens = g.Sum(x => x.InputTokens),
                    OutputTokens = g.Sum(x => x.OutputTokens),
                    TotalTokens = g.Sum(x => x.TotalTokens)
                })
                .OrderByDescending(u => u.TotalTokens)
                .ToList(),
            UsageByFeature = logs
                .GroupBy(l => l.FeatureKey)
                .Select(g => new TokenUsageByFeatureDto
                {
                    FeatureKey = g.Key,
                    RequestsCount = g.Count(),
                    InputTokens = g.Sum(x => x.InputTokens),
                    OutputTokens = g.Sum(x => x.OutputTokens),
                    TotalTokens = g.Sum(x => x.TotalTokens)
                })
                .OrderByDescending(f => f.TotalTokens)
                .ToList(),
            UsageByDate = logs
                .GroupBy(l => l.CreatedAt.ToString("yyyy-MM-dd"))
                .Select(g => new TokenUsageByDateDto
                {
                    Date = g.Key,
                    RequestsCount = g.Count(),
                    InputTokens = g.Sum(x => x.InputTokens),
                    OutputTokens = g.Sum(x => x.OutputTokens),
                    TotalTokens = g.Sum(x => x.TotalTokens)
                })
                .OrderByDescending(d => d.Date)
                .ToList(),
            RecentLogs = logs
                .Take(Math.Clamp(filter.Limit, 1, 500))
                .Select(l => new AITokenUsageLogDto
                {
                    Id = l.Id,
                    UserId = l.UserId,
                    UserName = l.User?.FullName ?? $"User #{l.UserId}",
                    UserRole = l.User?.Role?.Name ?? "Unknown",
                    FeatureKey = l.FeatureKey,
                    ConversationId = l.ConversationId,
                    ModelName = l.ModelName,
                    InputTokens = l.InputTokens,
                    OutputTokens = l.OutputTokens,
                    TotalTokens = l.TotalTokens,
                    IsSuccess = l.IsSuccess,
                    ErrorMessage = l.ErrorMessage,
                    CreatedAt = l.CreatedAt
                })
                .ToList()
        };

        return dashboard;
    }
}
