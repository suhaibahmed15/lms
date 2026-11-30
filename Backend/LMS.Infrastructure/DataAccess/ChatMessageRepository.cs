using LMS.Application.Repositories.Interfaces;
using LMS.Domain.Entities;
using LMS.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LMS.Infrastructure.DataAccess;

public class ChatMessageRepository : IChatMessageRepository
{
    private readonly ApplicationDbContext _context;

    public ChatMessageRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task AddAsync(ChatMessage message)
    {
        await _context.ChatMessages.AddAsync(message);
        await _context.SaveChangesAsync();
    }

    public async Task<List<ChatMessage>> GetBySessionIdAsync(string sessionId)
    {
        return await _context.ChatMessages
            .AsNoTracking()
            .Where(m => m.SessionId == sessionId && !m.IsDeleted)
            .OrderBy(m => m.Timestamp)
            .ToListAsync();
    }

    public async Task ClearSessionAsync(string sessionId)
    {
        var messages = await _context.ChatMessages
            .Where(m => m.SessionId == sessionId && !m.IsDeleted)
            .ToListAsync();

        foreach (var msg in messages)
        {
            msg.IsDeleted = true;
            msg.UpdatedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync();
    }
}
