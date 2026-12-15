
using LMS.Application.DTO.AIDocuments;
using LMS.Application.Repositories.Interfaces;
using LMS.Application.Services.Interfaces;

namespace LMS.Infrastructure.BusinessLogic;

public class AIConversationService : IAIConversationService
{
    private readonly IAIConversationRepository _repository;

    public AIConversationService(
        IAIConversationRepository repository)
    {
        _repository = repository;
    }

    public async Task<List<AIConversationResponseDto>>
        GetUserConversationsAsync(int userId)
    {
        if (userId <= 0)
            throw new UnauthorizedAccessException("Invalid user.");

        var conversations =
            await _repository.GetUserConversationsAsync(userId);

        return conversations.Select(c => new AIConversationResponseDto
        {
            Id = c.Id,
            Title = c.Title,
            CreatedAt = c.CreatedAt,
            UpdatedAt = c.UpdatedAt
        }).ToList();
    }

    public async Task<AIConversationDetailDto?> GetConversationAsync(
        int conversationId,
        int userId)
    {
        if (userId <= 0)
            throw new UnauthorizedAccessException("Invalid user.");

        if (conversationId <= 0)
            throw new ArgumentException("Invalid conversation ID.");

        var conversation =
            await _repository.GetConversationByIdAsync(
                conversationId,
                userId);

        if (conversation == null)
            return null;

        return new AIConversationDetailDto
        {
            Id = conversation.Id,
            Title = conversation.Title,
            CreatedAt = conversation.CreatedAt,

            Messages = conversation.Messages
                .OrderBy(m => m.CreatedAt)
                .Select(m => new AIConversationMessageDto
                {
                    Id = m.Id,
                    Role = m.Role,
                    Content = m.Content,
                    CreatedAt = m.CreatedAt,

                    Sources = m.Sources.Select(s =>
                        new AIConversationSourceDto
                        {
                            SourceType = s.SourceType,
                            SourceRecordId = s.SourceRecordId,
                            SourceTitle = s.SourceTitle,
                            Description = s.Description
                        }).ToList()
                }).ToList()
        };
    }

    public async Task<bool> DeleteConversationAsync(
        int conversationId,
        int userId)
    {
        if (userId <= 0)
            throw new UnauthorizedAccessException("Invalid user.");

        if (conversationId <= 0)
            throw new ArgumentException("Invalid conversation ID.");

        var conversation =
            await _repository.GetConversationByIdAsync(
                conversationId,
                userId);

        if (conversation == null)
            return false;

        // Soft delete the conversation and its child records.
        conversation.IsDeleted = true;

        foreach (var message in conversation.Messages)
        {
            message.IsDeleted = true;

            foreach (var source in message.Sources)
            {
                source.IsDeleted = true;
            }
        }

        await _repository.SaveChangesAsync();

        return true;
    }
}
