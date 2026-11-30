namespace LMS.Application.DTO.Chatbot;

public class KnowledgeChunkDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public string Keywords { get; set; } = string.Empty;
    public string SourceReference { get; set; } = string.Empty;
    public double RelevanceScore { get; set; }
    public List<string> MatchedTerms { get; set; } = new();
}
