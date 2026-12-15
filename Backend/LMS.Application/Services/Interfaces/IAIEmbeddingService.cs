namespace LMS.Application.Services.Interfaces;

public interface IAIEmbeddingService
{
    Task<float[]> GenerateEmbeddingAsync(
        string text,
        CancellationToken cancellationToken = default);
}