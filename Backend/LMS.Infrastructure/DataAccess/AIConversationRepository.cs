
using LMS.Application.Repositories.Interfaces;
using LMS.Domain.Entities;
using LMS.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LMS.Infrastructure.DataAccess;

public class AIConversationRepository : IAIConversationRepository
{
    private readonly ApplicationDbContext _context;

    public AIConversationRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task AddConversationAsync(AIConversation conversation)
    {
        await _context.AIConversations.AddAsync(conversation);
    }

    public async Task<AIConversation?> GetConversationByIdAsync(
        int conversationId,
        int userId)
    {
        return await _context.AIConversations
            .Where(c =>
                c.Id == conversationId &&
                c.UserId == userId &&
                !c.IsDeleted)
            .Include(c => c.Messages.Where(m => !m.IsDeleted))
                .ThenInclude(m => m.Sources.Where(s => !s.IsDeleted))
            .FirstOrDefaultAsync();
    }

    public async Task<List<AIConversation>> GetUserConversationsAsync(
        int userId)
    {
        return await _context.AIConversations
            .AsNoTracking()
            .Where(c =>
                c.UserId == userId &&
                !c.IsDeleted)
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync();
    }

    public async Task<List<AIChatMessage>> GetLatestMessagesAsync(
        int conversationId,
        int userId,
        int limit = 15)
    {
        if (limit < 1 || limit > 50)
            throw new ArgumentException("Invalid message limit.");

        var messages = await _context.AIChatMessages
            .AsNoTracking()
            .Where(m =>
                m.ConversationId == conversationId &&
                m.Conversation.UserId == userId &&
                !m.Conversation.IsDeleted &&
                !m.IsDeleted)
            .OrderByDescending(m => m.CreatedAt)
            .Take(limit)
            .ToListAsync();

        return messages
            .OrderBy(m => m.CreatedAt)
            .ToList();
    }

    public async Task AddMessageAsync(AIChatMessage message)
    {
        await _context.AIChatMessages.AddAsync(message);
    }

    public async Task AddTokenUsageAsync(AITokenUsageLog usageLog)
    {
        await _context.AITokenUsageLogs.AddAsync(usageLog);
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }
}
