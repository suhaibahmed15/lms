
using LMS.Application.Repositories.Interfaces;
using LMS.Domain.Entities;
using LMS.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LMS.Infrastructure.DataAccess;

public class AIDocumentRepository : IAIDocumentRepository
{
    private readonly ApplicationDbContext _context;

    public AIDocumentRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<User?> GetUserWithRoleAsync(int userId)
    {
        return await _context.Users
            .AsNoTracking()
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u =>
                u.Id == userId &&
                u.IsActive &&
                !u.IsDeleted);
    }

    public async Task AddAsync(AIDocument document)
    {
        await _context.AIDocuments.AddAsync(document);
    }

    public async Task<AIDocument?> GetByIdAsync(int documentId)
    {
        return await _context.AIDocuments
            .FirstOrDefaultAsync(d =>
                d.Id == documentId &&
                !d.IsDeleted);
    }

    public async Task<List<AIDocument>> GetAllAsync()
    {
        return await _context.AIDocuments
            .AsNoTracking()
            .Where(d => !d.IsDeleted)
            .OrderByDescending(d => d.CreatedAt)
            .ToListAsync();
    }

    public async Task<List<int>> GetCompletedDocumentIdsAsync(
        IReadOnlyCollection<int> documentIds)
    {
        if (documentIds == null || documentIds.Count == 0)
            return new List<int>();

        return await _context.AIDocuments
            .AsNoTracking()
            .Where(d =>
                documentIds.Contains(d.Id) &&
                !d.IsDeleted &&
                d.Status == "COMPLETED")
            .Select(d => d.Id)
            .ToListAsync();
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }
}
