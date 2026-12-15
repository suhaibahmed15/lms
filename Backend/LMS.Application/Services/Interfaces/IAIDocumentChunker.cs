using LMS.Application.DTO.AIDocuments;

namespace LMS.Application.Services.Interfaces;

public interface IAIDocumentChunker
{
    List<AIDocumentChunkDto> CreateChunks(
        string text,
        int chunkSize = 1000,
        int overlap = 150);
}