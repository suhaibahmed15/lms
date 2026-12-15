namespace LMS.Application.Services.Interfaces;

public interface IAIDocumentTextExtractor
{
    Task<string> ExtractTextAsync(
        Stream stream,
        string extension,
        CancellationToken cancellationToken = default);
}