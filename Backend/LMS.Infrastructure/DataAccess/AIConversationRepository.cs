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

    public async Task<List<AIConversation>> GetUserConversationsAsync(int userId)
    {
        return await _context.AIConversations
            .AsNoTracking()
            .Include(c => c.Messages.Where(m => !m.IsDeleted))
            .Where(c => c.UserId == userId && !c.IsDeleted)
            .OrderByDescending(c => c.UpdatedAt ?? c.CreatedAt)
            .ToListAsync();
    }

    public async Task<AIConversation?> GetUserConversationByIdAsync(int conversationId, int userId)
    {
        return await _context.AIConversations
            .FirstOrDefaultAsync(c => c.Id == conversationId && c.UserId == userId && !c.IsDeleted);
    }

    public async Task<AIConversation> CreateConversationAsync(AIConversation conversation)
    {
        await _context.AIConversations.AddAsync(conversation);
        await _context.SaveChangesAsync();
        return conversation;
    }

    public async Task<List<AIChatMessage>> GetConversationMessagesAsync(int conversationId)
    {
        return await _context.AIChatMessages
            .AsNoTracking()
            .Where(m => m.ConversationId == conversationId && !m.IsDeleted)
            .OrderBy(m => m.CreatedAt)
            .ThenBy(m => m.Id)
            .ToListAsync();
    }

    public async Task<List<AIChatMessage>> GetRecentContextMessagesAsync(int conversationId, int count = 12)
    {
        var recentDesc = await _context.AIChatMessages
            .AsNoTracking()
            .Where(m => m.ConversationId == conversationId && !m.IsDeleted)
            .OrderByDescending(m => m.CreatedAt)
            .ThenByDescending(m => m.Id)
            .Take(count)
            .ToListAsync();

        recentDesc.Reverse();
        return recentDesc;
    }

    public async Task<AIChatMessage> AddMessageAsync(AIChatMessage message)
    {
        await _context.AIChatMessages.AddAsync(message);
        await _context.SaveChangesAsync();
        return message;
    }

    public Task UpdateConversationAsync(AIConversation conversation)
    {
        _context.AIConversations.Update(conversation);
        return Task.CompletedTask;
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }
}
