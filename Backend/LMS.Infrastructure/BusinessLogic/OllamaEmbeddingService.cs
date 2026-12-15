
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using LMS.Application.Services.Interfaces;
using Microsoft.Extensions.Configuration;

namespace LMS.Infrastructure.BusinessLogic;

public class OllamaEmbeddingService : IAIEmbeddingService
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _configuration;

    public OllamaEmbeddingService(
        HttpClient httpClient,
        IConfiguration configuration)
    {
        _httpClient = httpClient;
        _configuration = configuration;
    }

    public async Task<float[]> GenerateEmbeddingAsync(
        string text,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            throw new ArgumentException(
                "Text cannot be empty.",
                nameof(text));
        }

        var baseUrl = _configuration["AI:Ollama:BaseUrl"]
            ?? "http://localhost:11434";

        var model = _configuration["AI:Ollama:EmbeddingModel"]
            ?? "nomic-embed-text";

        var expectedSize = _configuration.GetValue<int>(
            "AI:Ollama:VectorSize", 768);

        if (!Uri.TryCreate(
                baseUrl,
                UriKind.Absolute,
                out var baseUri) ||
            (baseUri.Scheme != Uri.UriSchemeHttp &&
             baseUri.Scheme != Uri.UriSchemeHttps))
        {
            throw new InvalidOperationException(
                "Ollama BaseUrl must be a valid HTTP or HTTPS URL.");
        }

        if (string.IsNullOrWhiteSpace(model))
        {
            throw new InvalidOperationException(
                "Ollama embedding model is not configured.");
        }

        if (expectedSize <= 0)
        {
            throw new InvalidOperationException(
                "Ollama vector size must be greater than zero.");
        }

        var url = $"{baseUri.ToString().TrimEnd('/')}/api/embed";

        var request = new OllamaEmbeddingRequest
        {
            Model = model,
            Input = text
        };

        using var response = await _httpClient.PostAsJsonAsync(
            url,
            request,
            cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            var error = await response.Content.ReadAsStringAsync(
                cancellationToken);

            if (error.Length > 1000)
                error = error[..1000];

            throw new HttpRequestException(
                $"Ollama embedding request failed. " +
                $"Status: {(int)response.StatusCode}. " +
                $"Details: {error}",
                null,
                response.StatusCode);
        }

        OllamaEmbeddingResponse? result;

        try
        {
            result = await response.Content.ReadFromJsonAsync
                <OllamaEmbeddingResponse>(
                    cancellationToken: cancellationToken);
        }
        catch (JsonException ex)
        {
            throw new InvalidOperationException(
                "Ollama returned an invalid embedding response.",
                ex);
        }

        var embedding = result?.Embeddings?.FirstOrDefault();

        if (embedding == null || embedding.Length == 0)
        {
            throw new InvalidOperationException(
                "Ollama returned an empty embedding.");
        }

        if (embedding.Length != expectedSize)
        {
            throw new InvalidOperationException(
                $"Expected {expectedSize} dimensions, " +
                $"but Ollama returned {embedding.Length}.");
        }

        if (embedding.Any(value => !float.IsFinite(value)))
        {
            throw new InvalidOperationException(
                "Ollama returned invalid embedding values.");
        }

        return embedding;
    }

    private class OllamaEmbeddingRequest
    {
        [JsonPropertyName("model")]
        public string Model { get; set; } = string.Empty;

        [JsonPropertyName("input")]
        public string Input { get; set; } = string.Empty;
    }

    private class OllamaEmbeddingResponse
    {
        [JsonPropertyName("embeddings")]
        public float[][]? Embeddings { get; set; }
    }
}
