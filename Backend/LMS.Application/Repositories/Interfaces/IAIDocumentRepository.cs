
using LMS.Domain.Entities;

namespace LMS.Application.Repositories.Interfaces;

public interface IAIDocumentRepository
{
    Task<User?> GetUserWithRoleAsync(int userId);

    Task AddAsync(AIDocument document);

    Task<AIDocument?> GetByIdAsync(int documentId);

    Task<List<AIDocument>> GetAllAsync();

    Task<List<int>> GetCompletedDocumentIdsAsync(
        IReadOnlyCollection<int> documentIds);

    Task SaveChangesAsync();
}
