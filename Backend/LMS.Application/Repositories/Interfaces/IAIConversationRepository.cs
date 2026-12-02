using LMS.Domain.Entities;

namespace LMS.Application.Repositories.Interfaces;

public interface IAIConversationRepository
{
    Task<List<AIConversation>> GetUserConversationsAsync(int userId);
    Task<AIConversation?> GetUserConversationByIdAsync(int conversationId, int userId);
    Task<AIConversation> CreateConversationAsync(AIConversation conversation);
    Task<List<AIChatMessage>> GetConversationMessagesAsync(int conversationId);
    Task<List<AIChatMessage>> GetRecentContextMessagesAsync(int conversationId, int count = 12);
    Task<AIChatMessage> AddMessageAsync(AIChatMessage message);
    Task UpdateConversationAsync(AIConversation conversation);
    Task SaveChangesAsync();
}
