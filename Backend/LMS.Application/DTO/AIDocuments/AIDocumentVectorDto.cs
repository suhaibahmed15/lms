
namespace LMS.Application.DTO.AIDocuments;

public class AIDocumentVectorDto
{
    public int ChunkIndex { get; set; }

    public string Text { get; set; } = string.Empty;

    public float[] Embedding { get; set; } = Array.Empty<float>();
}
