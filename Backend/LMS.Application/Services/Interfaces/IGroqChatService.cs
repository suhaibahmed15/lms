using LMS.Application.DTO.AIDocuments;

namespace LMS.Application.Services.Interfaces;

public interface IGroqChatService
{
    Task<GroqChatCompletionDto> GenerateResponseAsync(
        string systemPrompt,
        string userPrompt,
        CancellationToken cancellationToken = default);

    Task<GroqChatCompletionDto> GenerateResponseAsync(
        string systemPrompt,
        string userPrompt,
        IReadOnlyCollection<AIChatHistoryMessageDto> history,
        CancellationToken cancellationToken = default);



    public Task<GroqChatCompletionDto> GenerateResponseWithToolsAsync(
      int userId,
      string systemPrompt,
      string userPrompt,
      IReadOnlyCollection<AIChatHistoryMessageDto> history,
      CancellationToken cancellationToken = default)
    {
        return GenerateResponseAsync(
            systemPrompt,
            userPrompt,
            history,
            cancellationToken);
    }


}