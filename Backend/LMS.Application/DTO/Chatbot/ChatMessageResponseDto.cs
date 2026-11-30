namespace LMS.Application.DTO.Chatbot;

public class ChatMessageResponseDto
{
    public int Id { get; set; }

    public string SessionId { get; set; } = string.Empty;

    public string Role { get; set; } = string.Empty;

    public string Message { get; set; } = string.Empty;

    public DateTime Timestamp { get; set; }
}
