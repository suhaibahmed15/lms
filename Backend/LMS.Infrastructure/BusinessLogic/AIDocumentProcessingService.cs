
using LMS.Application.DTO.AIDocuments;
using LMS.Application.Repositories.Interfaces;
using LMS.Application.Services.Interfaces;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;

namespace LMS.Infrastructure.BusinessLogic;

public class AIDocumentProcessingService : IAIDocumentProcessingService
{
    private readonly IAIDocumentRepository _repository;
    private readonly IAIDocumentTextExtractor _textExtractor;
    private readonly IAIDocumentChunker _chunker;
    private readonly IAIEmbeddingService _embeddingService;
    private readonly IQdrantService _qdrantService;
    private readonly IWebHostEnvironment _environment;
    private readonly IConfiguration _configuration;

    public AIDocumentProcessingService(
        IAIDocumentRepository repository,
        IAIDocumentTextExtractor textExtractor,
        IAIDocumentChunker chunker,
        IAIEmbeddingService embeddingService,
        IQdrantService qdrantService,
        IWebHostEnvironment environment,
        IConfiguration configuration)
    {
        _repository = repository;
        _textExtractor = textExtractor;
        _chunker = chunker;
        _embeddingService = embeddingService;
        _qdrantService = qdrantService;
        _environment = environment;
        _configuration = configuration;
    }

    public async Task ProcessDocumentAsync(
        int documentId,
        CancellationToken cancellationToken = default)
    {
        if (documentId <= 0)
            throw new ArgumentException("Invalid document ID.");

        var document = await _repository.GetByIdAsync(documentId);

        if (document == null)
            throw new InvalidOperationException("AI document not found.");

        document.Status = "PROCESSING";
        document.ErrorMessage = null;

        await _repository.SaveChangesAsync();

        try
        {
            cancellationToken.ThrowIfCancellationRequested();

            var configuredPath =
                _configuration["AI:DocumentStoragePath"];

            var storageRoot = string.IsNullOrWhiteSpace(configuredPath)
                ? Path.Combine(
                    _environment.ContentRootPath,
                    "App_Data",
                    "AIKnowledgeDocuments")
                : Path.IsPathRooted(configuredPath)
                    ? configuredPath
                    : Path.Combine(
                        _environment.ContentRootPath,
                        configuredPath);

            storageRoot = Path.GetFullPath(storageRoot);

            var safeFileName = Path.GetFileName(document.StoredFileName);

            if (string.IsNullOrWhiteSpace(safeFileName))
                throw new InvalidOperationException(
                    "Invalid stored file name.");

            var filePath = Path.GetFullPath(
                Path.Combine(storageRoot, safeFileName));

            if (!filePath.StartsWith(
                storageRoot + Path.DirectorySeparatorChar,
                StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException(
                    "Invalid document storage path.");
            }

            if (!File.Exists(filePath))
                throw new FileNotFoundException(
                    "Uploaded document file was not found.");

            string extractedText;

            await using (var stream = new FileStream(
                filePath,
                FileMode.Open,
                FileAccess.Read,
                FileShare.Read,
                81920,
                useAsync: true))
            {
                extractedText = await _textExtractor.ExtractTextAsync(
                    stream,
                    document.FileExtension,
                    cancellationToken);
            }

            cancellationToken.ThrowIfCancellationRequested();

            if (string.IsNullOrWhiteSpace(extractedText))
                throw new InvalidOperationException(
                    "The document contains no readable text.");

            var chunks = _chunker.CreateChunks(extractedText);

            if (chunks == null || chunks.Count == 0)
                throw new InvalidOperationException(
                    "No readable document chunks were created.");

            var vectorChunks = new List<AIDocumentVectorDto>();

            foreach (var chunk in chunks)
            {
                cancellationToken.ThrowIfCancellationRequested();

                if (chunk == null ||
                    string.IsNullOrWhiteSpace(chunk.Text))
                {
                    continue;
                }

                var embedding =
                    await _embeddingService.GenerateEmbeddingAsync(
                        chunk.Text,
                        cancellationToken);

                vectorChunks.Add(new AIDocumentVectorDto
                {
                    ChunkIndex = chunk.ChunkIndex,
                    Text = chunk.Text,
                    Embedding = embedding
                });
            }

            if (vectorChunks.Count == 0)
                throw new InvalidOperationException(
                    "No valid document embeddings were generated.");

            await _qdrantService.StoreDocumentChunksAsync(
                document.Id,
                document.Title,
                document.OriginalFileName,
                document.AccessScope,
                vectorChunks,
                cancellationToken);

            cancellationToken.ThrowIfCancellationRequested();

            document.Status = "COMPLETED";
            document.ChunkCount = vectorChunks.Count;
            document.ErrorMessage = null;
            document.ProcessedAt = DateTime.UtcNow;

            await _repository.SaveChangesAsync();
        }
        catch (Exception ex)
        {
            document.Status = "FAILED";

            document.ErrorMessage = ex.Message.Length > 2000
                ? ex.Message[..2000]
                : ex.Message;

            document.ProcessedAt = DateTime.UtcNow;

            try
            {
                // Use an independent token so cleanup can run even
                // when the original processing token was cancelled.
                using var cleanupTimeout =
                    new CancellationTokenSource(TimeSpan.FromSeconds(30));

                await _qdrantService.DeleteDocumentChunksAsync(
                    document.Id,
                    cleanupTimeout.Token);
            }
            catch (Exception cleanupException)
            {
                var cleanupMessage =
                    "Qdrant cleanup failed: " + cleanupException.Message;

                document.ErrorMessage =
                    (document.ErrorMessage + " | " + cleanupMessage);

                if (document.ErrorMessage.Length > 2000)
                {
                    document.ErrorMessage =
                        document.ErrorMessage[..2000];
                }
            }

            await _repository.SaveChangesAsync();

            throw;
        }
    }
}
