using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using LMS.Application.DTO.AI;
using LMS.Application.Services.Interfaces;
using Microsoft.Extensions.Configuration;

namespace LMS.Infrastructure.BusinessLogic;

public class GroqClientService : IGroqClientService
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;

    public GroqClientService(
        IHttpClientFactory httpClientFactory,
        IConfiguration configuration)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
    }

    public async Task<GroqCompletionResult> SendChatCompletionAsync(
        List<GroqChatMessage> messages,
        double temperature = 0.25,
        bool jsonMode = true,
        CancellationToken cancellationToken = default)
    {
        var apiKey = _configuration["Groq:ApiKey"];
        var baseUrl = _configuration["Groq:BaseUrl"];
        var model = _configuration["Groq:Model"];

        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("Groq API key is not configured in User Secrets.");

        if (string.IsNullOrWhiteSpace(baseUrl) || string.IsNullOrWhiteSpace(model))
            throw new InvalidOperationException("Groq BaseUrl or Model configuration is incomplete.");

        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(45);

        var endpoint = new Uri(
            new Uri(baseUrl.EndsWith("/") ? baseUrl : baseUrl + "/"),
            "chat/completions");

        var payloadMessages = messages
            .Select(m => new { role = m.Role, content = m.Content })
            .ToList();

        using var request = new HttpRequestMessage(HttpMethod.Post, endpoint);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);

        if (jsonMode)
        {
            request.Content = JsonContent.Create(new
            {
                model,
                temperature,
                max_tokens = 2048,
                response_format = new { type = "json_object" },
                messages = payloadMessages
            });
        }
        else
        {
            request.Content = JsonContent.Create(new
            {
                model,
                temperature,
                max_tokens = 2048,
                messages = payloadMessages
            });
        }

        HttpResponseMessage response;
        try
        {
            response = await client.SendAsync(request, cancellationToken);
        }
        catch (TaskCanceledException ex) when (!cancellationToken.IsCancellationRequested)
        {
            throw new HttpRequestException("Groq API request timed out.", ex);
        }

        using (response)
        {
            var rawBody = await response.Content.ReadAsStringAsync(cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                throw new HttpRequestException(
                    $"Groq API error ({(int)response.StatusCode}): {rawBody}");
            }

            using var doc = JsonDocument.Parse(rawBody);
            var root = doc.RootElement;

            var content = root
                .GetProperty("choices")[0]
                .GetProperty("message")
                .GetProperty("content")
                .GetString();

            if (string.IsNullOrWhiteSpace(content))
                throw new InvalidOperationException("Groq API returned empty response content.");

            string resolvedModel = root.TryGetProperty("model", out var modelEl) &&
                                   modelEl.ValueKind == JsonValueKind.String
                ? modelEl.GetString() ?? model
                : model;

            int inputTokens = 0;
            int outputTokens = 0;
            int totalTokens = 0;
            bool hasUsage = false;

            if (root.TryGetProperty("usage", out var usageEl) &&
                usageEl.ValueKind == JsonValueKind.Object)
            {
                hasUsage = true;
                if (usageEl.TryGetProperty("prompt_tokens", out var pt) && pt.TryGetInt32(out var pVal))
                    inputTokens = pVal;
                if (usageEl.TryGetProperty("completion_tokens", out var ct) && ct.TryGetInt32(out var cVal))
                    outputTokens = cVal;
                if (usageEl.TryGetProperty("total_tokens", out var tt) && tt.TryGetInt32(out var tVal))
                    totalTokens = tVal;
            }

            return new GroqCompletionResult
            {
                Content = StripCodeFences(content),
                ModelName = resolvedModel,
                InputTokens = inputTokens,
                OutputTokens = outputTokens,
                TotalTokens = totalTokens,
                HasUsage = hasUsage
            };
        }
    }

    private static string StripCodeFences(string raw)
    {
        var content = (raw ?? string.Empty).Trim();
        if (!content.StartsWith("```")) return content;

        var firstNewLine = content.IndexOf('\n');
        if (firstNewLine >= 0)
            content = content[(firstNewLine + 1)..];

        var lastFence = content.LastIndexOf("```");
        if (lastFence >= 0)
            content = content[..lastFence];

        return content.Trim();
    }
}
