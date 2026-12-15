
using LMS.Application.DTO.AIDocuments;

namespace LMS.Application.Services.Interfaces;

public interface IAIDocumentRetrievalService
{
    Task<List<AIDocumentSearchResultDto>> RetrieveRelevantChunksAsync(
        int userId,
        AIDocumentRetrievalRequestDto request,
        CancellationToken cancellationToken = default);
}
