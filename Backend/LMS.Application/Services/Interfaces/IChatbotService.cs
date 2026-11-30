using LMS.Application.DTO.Chatbot;

namespace LMS.Application.Services.Interfaces;

public interface IChatbotService
{
    Task<ChatMessageResponseDto> SendMessageAsync(int? userId, SendChatMessageDto dto);

    Task<ChatHistoryResponseDto> GetHistoryAsync(string sessionId);

    Task<bool> ClearHistoryAsync(string sessionId);
}
