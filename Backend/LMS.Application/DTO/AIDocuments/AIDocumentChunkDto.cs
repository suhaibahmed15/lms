namespace LMS.Application.DTO.AIDocuments;

public class AIDocumentChunkDto
{
    public int ChunkIndex { get; set; }

    public string Text { get; set; } = string.Empty;
}