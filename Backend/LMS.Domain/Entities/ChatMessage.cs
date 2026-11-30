namespace LMS.Domain.Entities;

public class ChatMessage : BaseEntity
{
    public string SessionId { get; set; } = string.Empty;

    public int? UserId { get; set; }

    public string Role { get; set; } = "user"; // "user" or "assistant"

    public string Message { get; set; } = string.Empty;

    public DateTime Timestamp { get; set; } = DateTime.UtcNow;

    // Navigation
    public User? User { get; set; }
}
