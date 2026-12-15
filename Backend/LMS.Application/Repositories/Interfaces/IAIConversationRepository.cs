
using LMS.Domain.Entities;

namespace LMS.Application.Repositories.Interfaces;

public interface IAIConversationRepository
{
    Task AddConversationAsync(AIConversation conversation);

    Task<AIConversation?> GetConversationByIdAsync(
        int conversationId,
        int userId);

    Task<List<AIConversation>> GetUserConversationsAsync(int userId);

    Task<List<AIChatMessage>> GetLatestMessagesAsync(
        int conversationId,
        int userId,
        int limit = 15);

    Task AddMessageAsync(AIChatMessage message);

    Task AddTokenUsageAsync(AITokenUsageLog usageLog);

    Task SaveChangesAsync();
}
