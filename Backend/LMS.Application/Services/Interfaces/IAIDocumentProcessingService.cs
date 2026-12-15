namespace LMS.Application.Services.Interfaces;

public interface IAIDocumentProcessingService
{
    Task ProcessDocumentAsync(
        int documentId,
        CancellationToken cancellationToken = default);
}