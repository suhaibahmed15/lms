namespace LMS.Application.DTO.AIDocuments;

public class GroqChatCompletionDto
{
    public string Content { get; set; } = string.Empty;

    public string Model { get; set; } = string.Empty;

    public int PromptTokens { get; set; }

    public int CompletionTokens { get; set; }

    public int TotalTokens { get; set; }

    public string FinishReason { get; set; } = string.Empty;

    public List<GroqToolCallDto> ToolCalls { get; set; } = new();
}