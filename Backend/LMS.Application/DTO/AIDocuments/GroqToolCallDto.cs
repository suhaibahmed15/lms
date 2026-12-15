namespace LMS.Application.DTO.AIDocuments;

public class GroqToolCallDto
{
    public string Id { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string ArgumentsJson { get; set; } = "{}";
}