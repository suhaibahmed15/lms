using LMS.Application.DTO.AI;

namespace LMS.Application.Services.Interfaces;

public interface IAILoanAssistantService
{
    Task<List<ConversationDto>> GetUserConversationsAsync(int userId);
    Task<ConversationDto> CreateConversationAsync(int userId, CreateConversationDto? dto = null);
    Task<List<ChatMessageDto>> GetConversationMessagesAsync(int userId, int conversationId);
    Task<ConversationDto> RenameConversationAsync(int userId, int conversationId, RenameConversationDto dto);
    Task<bool> DeleteConversationAsync(int userId, int conversationId);
    Task<AssistantReplyResponseDto> AskAssistantAsync(int userId, SendAssistantMessageDto dto);
}
