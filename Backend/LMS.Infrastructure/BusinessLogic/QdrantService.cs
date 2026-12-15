
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Serialization;
using LMS.Application.DTO.AIDocuments;
using LMS.Application.Services.Interfaces;
using Microsoft.Extensions.Configuration;

namespace LMS.Infrastructure.BusinessLogic;

public class QdrantService : IQdrantService
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _configuration;

    public QdrantService(
        HttpClient httpClient,
        IConfiguration configuration)
    {
        _httpClient = httpClient;
        _configuration = configuration;
    }

    public async Task<bool> TestConnectionAsync(
        CancellationToken cancellationToken = default)
    {
        var endpoint = GetEndpoint();
        var apiKey = GetRequiredSetting("AI:Qdrant:ApiKey");

        using var request = new HttpRequestMessage(
            HttpMethod.Get,
            $"{endpoint}/collections");

        request.Headers.Add("api-key", apiKey);

        using var response = await _httpClient.SendAsync(
            request,
            cancellationToken);

        return response.IsSuccessStatusCode;
    }

    public async Task StoreDocumentChunksAsync(
        int documentId,
        string title,
        string originalFileName,
        string accessScope,
        IReadOnlyCollection<AIDocumentVectorDto> chunks,
        CancellationToken cancellationToken = default)
    {
        if (documentId <= 0)
            throw new ArgumentException("Invalid document ID.");

        if (string.IsNullOrWhiteSpace(title))
            throw new ArgumentException("Document title is required.");

        if (string.IsNullOrWhiteSpace(originalFileName))
            throw new ArgumentException("Original file name is required.");

        accessScope = NormalizeAccessScope(accessScope);

        if (chunks == null || chunks.Count == 0)
            throw new ArgumentException("No document chunks provided.");

        var endpoint = GetEndpoint();
        var apiKey = GetRequiredSetting("AI:Qdrant:ApiKey");
        var collection = GetRequiredSetting(
            "AI:Qdrant:CollectionName");

        var vectorSize = GetVectorSize();

        var chunkIndexes = new HashSet<int>();

        foreach (var chunk in chunks)
        {
            if (chunk == null)
                throw new ArgumentException("A chunk cannot be null.");

            if (string.IsNullOrWhiteSpace(chunk.Text))
                throw new ArgumentException("Chunk text cannot be empty.");

            if (chunk.Embedding == null ||
                chunk.Embedding.Length != vectorSize)
            {
                throw new ArgumentException(
                    $"Every embedding must contain {vectorSize} dimensions.");
            }

            if (chunk.Embedding.Any(value => !float.IsFinite(value)))
            {
                throw new ArgumentException(
                    "Embedding contains invalid numeric values.");
            }

            if (chunk.ChunkIndex < 0)
                throw new ArgumentException("Invalid chunk index.");

            if (!chunkIndexes.Add(chunk.ChunkIndex))
            {
                throw new ArgumentException(
                    "Duplicate chunk indexes are not allowed.");
            }
        }

        var url =
            $"{endpoint}/collections/{Uri.EscapeDataString(collection)}/points?wait=true";

        foreach (var batch in chunks.Chunk(100))
        {
            cancellationToken.ThrowIfCancellationRequested();

            var points = batch.Select(chunk => new
            {
                id = CreatePointId(documentId, chunk.ChunkIndex),
                vector = chunk.Embedding,
                payload = new
                {
                    document_id = documentId,
                    chunk_index = chunk.ChunkIndex,
                    text = chunk.Text,
                    title,
                    original_file_name = originalFileName,
                    access_scope = accessScope
                }
            }).ToList();

            var body = new { points };

            using var request = new HttpRequestMessage(
                HttpMethod.Put,
                url);

            request.Headers.Add("api-key", apiKey);
            request.Content = JsonContent.Create(body);

            using var response = await _httpClient.SendAsync(
                request,
                cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                var error = await ReadErrorAsync(
                    response,
                    cancellationToken);

                throw new HttpRequestException(
                    $"Qdrant vector storage failed. " +
                    $"Status: {(int)response.StatusCode}. Details: {error}",
                    null,
                    response.StatusCode);
            }
        }
    }

    public async Task<List<AIDocumentSearchResultDto>> SearchSimilarChunksAsync(
        float[] embedding,
        IReadOnlyCollection<string> allowedAccessScopes,
        int limit = 5,
        CancellationToken cancellationToken = default)
    {
        if (embedding == null || embedding.Length == 0)
            throw new ArgumentException("Embedding cannot be empty.");

        var vectorSize = GetVectorSize();

        if (embedding.Length != vectorSize)
        {
            throw new ArgumentException(
                $"Embedding must contain {vectorSize} dimensions.");
        }

        if (embedding.Any(value => !float.IsFinite(value)))
        {
            throw new ArgumentException(
                "Embedding contains invalid numeric values.");
        }

        if (allowedAccessScopes == null ||
            allowedAccessScopes.Count == 0)
        {
            throw new ArgumentException(
                "At least one permitted access scope is required.");
        }

        var normalizedScopes = allowedAccessScopes
            .Select(NormalizeAccessScope)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        if (limit <= 0 || limit > 20)
        {
            throw new ArgumentException(
                "Search limit must be between 1 and 20.");
        }

        var endpoint = GetEndpoint();
        var apiKey = GetRequiredSetting("AI:Qdrant:ApiKey");
        var collection = GetRequiredSetting(
            "AI:Qdrant:CollectionName");

        var url =
            $"{endpoint}/collections/{Uri.EscapeDataString(collection)}/points/search";

        var body = new
        {
            vector = embedding,
            limit,
            filter = new
            {
                must = new[]
                {
                    new
                    {
                        key = "access_scope",
                        match = new
                        {
                            any = normalizedScopes
                        }
                    }
                }
            },
            with_payload = true,
            with_vector = false
        };

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            url);

        request.Headers.Add("api-key", apiKey);
        request.Content = JsonContent.Create(body);

        using var response = await _httpClient.SendAsync(
            request,
            cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            var error = await ReadErrorAsync(
                response,
                cancellationToken);

            throw new HttpRequestException(
                $"Qdrant vector search failed. " +
                $"Status: {(int)response.StatusCode}. Details: {error}",
                null,
                response.StatusCode);
        }

        var result =
            await response.Content.ReadFromJsonAsync<QdrantSearchResponse>(
                cancellationToken: cancellationToken);

        return result?.Result?
            .Where(point =>
                point.Payload != null &&
                point.Payload.DocumentId > 0 &&
                normalizedScopes.Contains(
                    point.Payload.AccessScope ?? string.Empty,
                    StringComparer.OrdinalIgnoreCase))
            .Select(point => new AIDocumentSearchResultDto
            {
                DocumentId = point.Payload!.DocumentId,
                ChunkIndex = point.Payload.ChunkIndex,
                Text = point.Payload.Text ?? string.Empty,
                Title = point.Payload.Title ?? string.Empty,
                OriginalFileName =
                    point.Payload.OriginalFileName ?? string.Empty,
                AccessScope = point.Payload.AccessScope ?? string.Empty,
                Score = point.Score
            })
            .ToList() ?? new List<AIDocumentSearchResultDto>();
    }

    public async Task DeleteDocumentChunksAsync(
        int documentId,
        CancellationToken cancellationToken = default)
    {
        if (documentId <= 0)
            throw new ArgumentException("Invalid document ID.");

        var endpoint = GetEndpoint();
        var apiKey = GetRequiredSetting("AI:Qdrant:ApiKey");
        var collection = GetRequiredSetting(
            "AI:Qdrant:CollectionName");

        var url =
            $"{endpoint}/collections/{Uri.EscapeDataString(collection)}/points/delete?wait=true";

        var body = new
        {
            filter = new
            {
                must = new[]
                {
                    new
                    {
                        key = "document_id",
                        match = new
                        {
                            value = documentId
                        }
                    }
                }
            }
        };

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            url);

        request.Headers.Add("api-key", apiKey);
        request.Content = JsonContent.Create(body);

        using var response = await _httpClient.SendAsync(
            request,
            cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            var error = await ReadErrorAsync(
                response,
                cancellationToken);

            throw new HttpRequestException(
                $"Qdrant document vector deletion failed. " +
                $"Status: {(int)response.StatusCode}. Details: {error}",
                null,
                response.StatusCode);
        }
    }

    private string GetEndpoint()
    {
        var endpoint = GetRequiredSetting("AI:Qdrant:Endpoint");

        if (!Uri.TryCreate(
                endpoint,
                UriKind.Absolute,
                out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp &&
             uri.Scheme != Uri.UriSchemeHttps))
        {
            throw new InvalidOperationException(
                "Qdrant endpoint must be a valid HTTP or HTTPS URL.");
        }

        return uri.ToString().TrimEnd('/');
    }

    private string GetRequiredSetting(string key)
    {
        var value = _configuration[key];

        if (string.IsNullOrWhiteSpace(value))
        {
            throw new InvalidOperationException(
                $"Configuration '{key}' is missing.");
        }

        return value.Trim();
    }

    private int GetVectorSize()
    {
        var vectorSize = _configuration.GetValue<int>(
            "AI:Ollama:VectorSize", 768);

        if (vectorSize <= 0)
        {
            throw new InvalidOperationException(
                "Configured vector size must be greater than zero.");
        }

        return vectorSize;
    }

    private static string NormalizeAccessScope(string accessScope)
    {
        if (string.IsNullOrWhiteSpace(accessScope))
            throw new ArgumentException(
                "Document access scope is required.");

        var normalized = accessScope.Trim().ToUpperInvariant();

        if (normalized != "STAFF" && normalized != "CUSTOMER")
        {
            throw new ArgumentException(
                "Invalid document access scope.");
        }

        return normalized;
    }

    private static async Task<string> ReadErrorAsync(
        HttpResponseMessage response,
        CancellationToken cancellationToken)
    {
        var error = await response.Content.ReadAsStringAsync(
            cancellationToken);

        return error.Length > 1000
            ? error[..1000]
            : error;
    }

    private sealed class QdrantSearchResponse
    {
        [JsonPropertyName("result")]
        public List<QdrantSearchPoint>? Result { get; set; }
    }

    private sealed class QdrantSearchPoint
    {
        [JsonPropertyName("score")]
        public double Score { get; set; }

        [JsonPropertyName("payload")]
        public QdrantSearchPayload? Payload { get; set; }
    }

    private sealed class QdrantSearchPayload
    {
        [JsonPropertyName("document_id")]
        public int DocumentId { get; set; }

        [JsonPropertyName("chunk_index")]
        public int ChunkIndex { get; set; }

        [JsonPropertyName("text")]
        public string? Text { get; set; }

        [JsonPropertyName("title")]
        public string? Title { get; set; }

        [JsonPropertyName("original_file_name")]
        public string? OriginalFileName { get; set; }

        [JsonPropertyName("access_scope")]
        public string? AccessScope { get; set; }
    }

    private static string CreatePointId(
        int documentId,
        int chunkIndex)
    {
        var input = $"{documentId}:{chunkIndex}";
        var hash = SHA256.HashData(
            Encoding.UTF8.GetBytes(input));

        return new Guid(hash.AsSpan(0, 16)).ToString();
    }
}
