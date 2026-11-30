using LMS.Domain.Entities;

namespace LMS.Application.Repositories.Interfaces;

public interface IChatMessageRepository
{
    Task AddAsync(ChatMessage message);

    Task<List<ChatMessage>> GetBySessionIdAsync(string sessionId);

    Task ClearSessionAsync(string sessionId);
}
