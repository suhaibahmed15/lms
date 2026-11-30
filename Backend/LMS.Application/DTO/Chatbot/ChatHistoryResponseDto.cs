namespace LMS.Application.DTO.Chatbot;

public class ChatHistoryResponseDto
{
    public string SessionId { get; set; } = string.Empty;

    public List<ChatMessageResponseDto> Messages { get; set; } = new();
}
