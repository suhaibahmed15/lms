
using LMS.Application.DTO.AIDocuments;

namespace LMS.Application.Services.Interfaces;

public interface IAIConversationService
{
    Task<List<AIConversationResponseDto>> GetUserConversationsAsync(
        int userId);

    Task<AIConversationDetailDto?> GetConversationAsync(
        int conversationId,
        int userId);

    Task<bool> DeleteConversationAsync(
        int conversationId,
        int userId);
}
