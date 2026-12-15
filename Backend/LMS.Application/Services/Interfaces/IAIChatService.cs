
using LMS.Application.DTO.AIDocuments;

namespace LMS.Application.Services.Interfaces;

public interface IAIChatService
{
    Task<AIChatResponseDto> SendMessageAsync(
        int userId,
        AIChatRequestDto request,
        CancellationToken cancellationToken = default);
}
