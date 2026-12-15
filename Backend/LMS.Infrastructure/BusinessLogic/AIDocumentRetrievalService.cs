
using LMS.Application.DTO.AIDocuments;
using LMS.Application.Repositories.Interfaces;
using LMS.Application.Services.Interfaces;

namespace LMS.Infrastructure.BusinessLogic;

public class AIDocumentRetrievalService : IAIDocumentRetrievalService
{
    private readonly IAIEmbeddingService _embeddingService;
    private readonly IQdrantService _qdrantService;
    private readonly IAIDocumentRepository _repository;

    public AIDocumentRetrievalService(
        IAIEmbeddingService embeddingService,
        IQdrantService qdrantService,
        IAIDocumentRepository repository)
    {
        _embeddingService = embeddingService;
        _qdrantService = qdrantService;
        _repository = repository;
    }

    public async Task<List<AIDocumentSearchResultDto>> RetrieveRelevantChunksAsync(
        int userId,
        AIDocumentRetrievalRequestDto request,
        CancellationToken cancellationToken = default)
    {
        if (userId <= 0)
        {
            throw new UnauthorizedAccessException(
                "Invalid user.");
        }

        if (request == null)
        {
            throw new ArgumentNullException(nameof(request));
        }

        if (string.IsNullOrWhiteSpace(request.Question))
        {
            throw new ArgumentException(
                "Question is required.");
        }

        if (request.Question.Length > 2000)
        {
            throw new ArgumentException(
                "Question cannot exceed 2000 characters.");
        }

        if (request.Limit < 1 || request.Limit > 20)
        {
            throw new ArgumentException(
                "Search limit must be between 1 and 20.");
        }

        cancellationToken.ThrowIfCancellationRequested();

        // Retrieve the authenticated user's actual role from SQL Server.
        var user = await _repository.GetUserWithRoleAsync(userId);

        if (user == null || user.Role == null)
        {
            throw new UnauthorizedAccessException(
                "User not found or inactive.");
        }

        var roleKey = user.Role.Key?.Trim().ToUpperInvariant();

        if (string.IsNullOrWhiteSpace(roleKey))
        {
            throw new UnauthorizedAccessException(
                "User role is invalid.");
        }

        // Determine permitted document scopes using the SQL role.
        IReadOnlyCollection<string> allowedScopes = roleKey switch
        {
            "ADMIN" => new[] { "STAFF", "CUSTOMER" },

            "MANAGER" => new[] { "STAFF", "CUSTOMER" },

            "OFFICER" => new[] { "STAFF", "CUSTOMER" },

            "CUSTOMER" => new[] { "CUSTOMER" },

            _ => throw new UnauthorizedAccessException(
                "Your role is not authorized to search AI documents.")
        };

        cancellationToken.ThrowIfCancellationRequested();

        // Generate the question embedding.
        var embedding = await _embeddingService.GenerateEmbeddingAsync(
            request.Question.Trim(),
            cancellationToken);

        cancellationToken.ThrowIfCancellationRequested();

        if (embedding == null || embedding.Length == 0)
        {
            throw new InvalidOperationException(
                "Question embedding could not be generated.");
        }

        // Search only within permitted Qdrant document scopes.
        var results = await _qdrantService.SearchSimilarChunksAsync(
            embedding,
            allowedScopes,
            request.Limit,
            cancellationToken);

        cancellationToken.ThrowIfCancellationRequested();

        if (results == null || results.Count == 0)
        {
            return new List<AIDocumentSearchResultDto>();
        }

        // Collect valid document IDs returned by Qdrant.
        var documentIds = results
            .Where(r => r != null && r.DocumentId > 0)
            .Select(r => r.DocumentId)
            .Distinct()
            .ToList();

        if (documentIds.Count == 0)
        {
            return new List<AIDocumentSearchResultDto>();
        }

        // Verify document status and deletion state in SQL Server.
        var completedDocumentIds =
            await _repository.GetCompletedDocumentIdsAsync(documentIds);

        cancellationToken.ThrowIfCancellationRequested();

        var completedIdSet = completedDocumentIds.ToHashSet();

        // Return only chunks belonging to completed SQL documents.
        return results
            .Where(r =>
                r != null &&
                completedIdSet.Contains(r.DocumentId) &&
                allowedScopes.Contains(
                    r.AccessScope,
                    StringComparer.OrdinalIgnoreCase))
            .ToList();
    }
}
