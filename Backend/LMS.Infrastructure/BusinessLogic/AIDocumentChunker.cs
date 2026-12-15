
using LMS.Application.DTO.AIDocuments;
using LMS.Application.Services.Interfaces;

namespace LMS.Infrastructure.BusinessLogic;

public class AIDocumentChunker : IAIDocumentChunker
{
    private const int MaxChunkSize = 2000;
    private const int MaxDocumentCharacters = 2_000_000;

    public List<AIDocumentChunkDto> CreateChunks(
        string text,
        int chunkSize = 1000,
        int overlap = 150)
    {
        if (string.IsNullOrWhiteSpace(text))
            throw new ArgumentException(
                "Document text cannot be empty.");

        if (text.Length > MaxDocumentCharacters)
            throw new ArgumentException(
                "Document text exceeds the allowed limit.");

        if (chunkSize <= 0 || chunkSize > MaxChunkSize)
            throw new ArgumentException(
                $"Chunk size must be between 1 and {MaxChunkSize}.");

        if (overlap < 0 || overlap >= chunkSize)
            throw new ArgumentException(
                "Overlap must be zero or greater and smaller than chunk size.");

        var chunks = new List<AIDocumentChunkDto>();

        text = text.Trim();

        int startIndex = 0;
        int chunkIndex = 0;

        while (startIndex < text.Length)
        {
            int length = Math.Min(
                chunkSize,
                text.Length - startIndex);

            string chunkText = text
                .Substring(startIndex, length)
                .Trim();

            if (!string.IsNullOrWhiteSpace(chunkText))
            {
                chunks.Add(new AIDocumentChunkDto
                {
                    ChunkIndex = chunkIndex,
                    Text = chunkText
                });

                chunkIndex++;
            }

            if (startIndex + length >= text.Length)
                break;

            startIndex += chunkSize - overlap;
        }

        return chunks;
    }
}
