using LMS.Application.Repositories.Interfaces;
using LMS.Domain.Entities;
using LMS.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LMS.Infrastructure.DataAccess;

public class AIAnalysisResultRepository : IAIAnalysisResultRepository
{
    private readonly ApplicationDbContext _context;

    public AIAnalysisResultRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task AddAsync(AIAnalysisResult result)
    {
        await _context.AIAnalysisResults.AddAsync(result);
    }

    public async Task<List<AIAnalysisResult>> GetByLoanApplicationIdAsync(int loanApplicationId)
    {
        return await _context.AIAnalysisResults
            .AsNoTracking()
            .Include(a => a.LoanApplication)
                .ThenInclude(app => app.ApplicantUser)
            .Include(a => a.LoanApplication)
                .ThenInclude(app => app.LoanType)
            .Include(a => a.LoanApplication)
                .ThenInclude(app => app.Status)
            .Include(a => a.AnalyzedByUser)
            .Where(a => a.LoanApplicationId == loanApplicationId && !a.IsDeleted)
            .OrderByDescending(a => a.GeneratedAt)
            .ToListAsync();
    }

    public async Task<List<AIAnalysisResult>> GetRecentAsync(int? restrictToOfficerUserId = null, int take = 30)
    {
        var query = _context.AIAnalysisResults
            .AsNoTracking()
            .Include(a => a.LoanApplication)
                .ThenInclude(app => app.ApplicantUser)
            .Include(a => a.LoanApplication)
                .ThenInclude(app => app.LoanType)
            .Include(a => a.LoanApplication)
                .ThenInclude(app => app.Status)
            .Include(a => a.AnalyzedByUser)
            .Where(a => !a.IsDeleted && !a.LoanApplication.IsDeleted);

        if (restrictToOfficerUserId.HasValue)
        {
            query = query.Where(a => a.LoanApplication.AssignedToUserId == restrictToOfficerUserId.Value);
        }

        return await query
            .OrderByDescending(a => a.GeneratedAt)
            .Take(take)
            .ToListAsync();
    }

    public async Task<AIAnalysisResult?> GetByIdAsync(int id)
    {
        return await _context.AIAnalysisResults
            .AsNoTracking()
            .Include(a => a.LoanApplication)
                .ThenInclude(app => app.ApplicantUser)
            .Include(a => a.LoanApplication)
                .ThenInclude(app => app.LoanType)
            .Include(a => a.LoanApplication)
                .ThenInclude(app => app.Status)
            .Include(a => a.AnalyzedByUser)
            .FirstOrDefaultAsync(a => a.Id == id && !a.IsDeleted);
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }
}
