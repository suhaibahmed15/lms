using LMS.Application.DTO.AI;

namespace LMS.Application.Services.Interfaces;

public interface IGroqClientService
{
    Task<GroqCompletionResult> SendChatCompletionAsync(
        List<GroqChatMessage> messages,
        double temperature = 0.25,
        bool jsonMode = true,
        CancellationToken cancellationToken = default);
}
