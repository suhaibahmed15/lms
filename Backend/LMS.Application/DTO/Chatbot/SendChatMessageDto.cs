using System.ComponentModel.DataAnnotations;

namespace LMS.Application.DTO.Chatbot;

public class SendChatMessageDto
{
    public string? SessionId { get; set; }

    [Required]
    [StringLength(4000, MinimumLength = 1)]
    public string Message { get; set; } = string.Empty;
}
