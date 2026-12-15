
using LMS.Application.DTO.AIDocuments;

namespace LMS.Application.Services.Interfaces;

public interface IQdrantService
{
    Task<bool> TestConnectionAsync(
        CancellationToken cancellationToken = default);

    Task StoreDocumentChunksAsync(
        int documentId,
        string title,
        string originalFileName,
        string accessScope,
        IReadOnlyCollection<AIDocumentVectorDto> chunks,
        CancellationToken cancellationToken = default);

    Task<List<AIDocumentSearchResultDto>> SearchSimilarChunksAsync(
        float[] embedding,
        IReadOnlyCollection<string> allowedAccessScopes,
        int limit = 5,
        CancellationToken cancellationToken = default);

    Task DeleteDocumentChunksAsync(
        int documentId,
        CancellationToken cancellationToken = default);

}
