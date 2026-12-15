
using System.Linq;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using LMS.Application.DTO.AIDocuments;
using LMS.Application.Services.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace LMS.Infrastructure.BusinessLogic;

public class GroqChatService : IGroqChatService
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _configuration;
    private readonly IAILoanToolService _aiLoanToolService;
    private readonly ILogger<GroqChatService> _logger;

    private const int MaxToolRounds = 3;

    public GroqChatService(
        HttpClient httpClient,
        IConfiguration configuration,
        IAILoanToolService aiLoanToolService,
        ILogger<GroqChatService> logger)
    {
        _httpClient = httpClient;
        _configuration = configuration;
        _aiLoanToolService = aiLoanToolService;
        _logger = logger;
    }

    // Normal chat without tools
    public Task<GroqChatCompletionDto> GenerateResponseAsync(
        string systemPrompt,
        string userPrompt,
        CancellationToken cancellationToken = default)
    {
        return GenerateResponseAsync(
            systemPrompt,
            userPrompt,
            Array.Empty<AIChatHistoryMessageDto>(),
            cancellationToken);
    }

    // Normal chat with conversation history
    public async Task<GroqChatCompletionDto> GenerateResponseAsync(
        string systemPrompt,
        string userPrompt,
        IReadOnlyCollection<AIChatHistoryMessageDto> history,
        CancellationToken cancellationToken = default)
    {
        var messages = BuildMessages(
            systemPrompt,
            userPrompt,
            history);

        var model = GetModel();

        var requestBody = new
        {
            model,
            messages,
            temperature = 0.2,
            max_tokens = 1000
        };

        return await SendGroqRequestAsync(
            requestBody,
            cancellationToken);
    }

    // AI Agent with function calling
    public async Task<GroqChatCompletionDto> GenerateResponseWithToolsAsync(
        int userId,
        string systemPrompt,
        string userPrompt,
        IReadOnlyCollection<AIChatHistoryMessageDto> history,
        CancellationToken cancellationToken = default)
    {
        if (userId <= 0)
        {
            throw new UnauthorizedAccessException("Invalid user.");
        }

        _logger.LogInformation(
            "AI Agent execution started.");

        var messages = BuildMessages(
            systemPrompt,
            userPrompt,
            history);

        var model = GetModel();

        var totalPromptTokens = 0;
        var totalCompletionTokens = 0;
        var totalTokens = 0;

        for (var round = 0; round <= MaxToolRounds; round++)
        {
            _logger.LogInformation(
                "AI Agent execution round {Round} started.",
                round + 1);

            var requestBody = new
            {
                model,
                messages,
                tools = GetLoanTools(),
                tool_choice = "auto",
                parallel_tool_calls = false,
                temperature = 0.2,
                max_tokens = 1000
            };

            var completion = await SendGroqRequestAsync(
                requestBody,
                cancellationToken);

            totalPromptTokens += completion.PromptTokens;
            totalCompletionTokens += completion.CompletionTokens;
            totalTokens += completion.TotalTokens;

            // No tool requested: return final AI response
            if (completion.ToolCalls.Count == 0)
            {
                if (string.IsNullOrWhiteSpace(completion.Content))
                {
                    _logger.LogWarning(
                        "AI Agent returned an empty response.");

                    throw new InvalidOperationException(
                        "Groq returned an empty response.");
                }

                completion.PromptTokens = totalPromptTokens;
                completion.CompletionTokens = totalCompletionTokens;
                completion.TotalTokens = totalTokens;

                _logger.LogInformation(
                    "AI Agent execution completed. Total tokens: {TotalTokens}.",
                    totalTokens);

                return completion;
            }

            // Stop additional tool execution after the limit
            if (round == MaxToolRounds)
            {
                _logger.LogWarning(
                    "AI Agent reached the maximum tool execution limit.");

                return new GroqChatCompletionDto
                {
                    Content = "I could not complete the requested operation within the allowed tool execution limit.",
                    Model = completion.Model,
                    FinishReason = "tool_limit_reached",
                    PromptTokens = totalPromptTokens,
                    CompletionTokens = totalCompletionTokens,
                    TotalTokens = totalTokens
                };
            }

            // Add Groq tool-call message
            messages.Add(new
            {
                role = "assistant",
                content = string.IsNullOrWhiteSpace(completion.Content)
                    ? null
                    : completion.Content,

                tool_calls = completion.ToolCalls.Select(toolCall => new
                {
                    id = toolCall.Id,
                    type = "function",
                    function = new
                    {
                        name = toolCall.Name,
                        arguments = toolCall.ArgumentsJson
                    }
                }).ToArray()
            });

            // Execute requested tools
            foreach (var toolCall in completion.ToolCalls)
            {
                cancellationToken.ThrowIfCancellationRequested();

                var toolResult = await ExecuteLoanToolAsync(
                    userId,
                    toolCall,
                    cancellationToken);

                messages.Add(new
                {
                    role = "tool",
                    tool_call_id = toolCall.Id,
                    content = toolResult
                });
            }
        }

        throw new InvalidOperationException(
            "AI agent execution ended unexpectedly.");
    }

    // Build system, history and user messages
    private static List<object> BuildMessages(
        string systemPrompt,
        string userPrompt,
        IReadOnlyCollection<AIChatHistoryMessageDto> history)
    {
        var messages = new List<object>
        {
            new
            {
                role = "system",
                content = systemPrompt
            }
        };

        foreach (var message in history)
        {
            if (message.Role != "User" &&
                message.Role != "Assistant")
            {
                continue;
            }

            messages.Add(new
            {
                role = message.Role.ToLowerInvariant(),
                content = message.Content
            });
        }

        messages.Add(new
        {
            role = "user",
            content = userPrompt
        });

        return messages;
    }

    // Send request to Groq and parse response
    private async Task<GroqChatCompletionDto> SendGroqRequestAsync(
        object requestBody,
        CancellationToken cancellationToken)
    {
        var apiKey = _configuration["AI:Groq:ApiKey"];
        var baseUrl = _configuration["AI:Groq:BaseUrl"];

        if (string.IsNullOrWhiteSpace(apiKey) ||
            string.IsNullOrWhiteSpace(baseUrl))
        {
            throw new InvalidOperationException(
                "Groq configuration is incomplete.");
        }

        var requestUrl =
            $"{baseUrl.TrimEnd('/')}/chat/completions";

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            requestUrl);

        request.Headers.Authorization =
            new AuthenticationHeaderValue("Bearer", apiKey);

        request.Content = JsonContent.Create(requestBody);

        using var response = await _httpClient.SendAsync(
            request,
            cancellationToken);

        var responseContent =
            await response.Content.ReadAsStringAsync(
                cancellationToken);

        // Safe HTTP error handling
        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError(
                "Groq API request failed with HTTP status {StatusCode}.",
                (int)response.StatusCode);

            throw new HttpRequestException(
                $"Groq API request failed with status {(int)response.StatusCode}.");
        }

        using var json = JsonDocument.Parse(responseContent);

        var root = json.RootElement;
        var choice = root.GetProperty("choices")[0];
        var messageElement = choice.GetProperty("message");

        var content = string.Empty;

        if (messageElement.TryGetProperty(
                "content", out var contentElement) &&
            contentElement.ValueKind == JsonValueKind.String)
        {
            content = contentElement.GetString() ?? string.Empty;
        }

        var toolCalls = new List<GroqToolCallDto>();

        if (messageElement.TryGetProperty(
                "tool_calls", out var toolCallsElement) &&
            toolCallsElement.ValueKind == JsonValueKind.Array)
        {
            foreach (var toolCall in toolCallsElement.EnumerateArray())
            {
                var function = toolCall.GetProperty("function");

                toolCalls.Add(new GroqToolCallDto
                {
                    Id = toolCall.GetProperty("id").GetString()
                        ?? string.Empty,

                    Name = function.GetProperty("name").GetString()
                        ?? string.Empty,

                    ArgumentsJson = function.GetProperty("arguments")
                        .GetString() ?? "{}"
                });
            }
        }

        var usage = root.TryGetProperty(
            "usage", out var usageElement)
                ? usageElement
                : default;

        return new GroqChatCompletionDto
        {
            Content = content.Trim(),

            Model = root.TryGetProperty(
                "model", out var modelElement)
                    ? modelElement.GetString() ?? string.Empty
                    : string.Empty,

            FinishReason = choice.TryGetProperty(
                "finish_reason", out var finishReason)
                    ? finishReason.GetString() ?? string.Empty
                    : string.Empty,

            ToolCalls = toolCalls,

            PromptTokens =
                usage.ValueKind == JsonValueKind.Object &&
                usage.TryGetProperty("prompt_tokens", out var prompt)
                    ? prompt.GetInt32()
                    : 0,

            CompletionTokens =
                usage.ValueKind == JsonValueKind.Object &&
                usage.TryGetProperty("completion_tokens", out var completion)
                    ? completion.GetInt32()
                    : 0,

            TotalTokens =
                usage.ValueKind == JsonValueKind.Object &&
                usage.TryGetProperty("total_tokens", out var total)
                    ? total.GetInt32()
                    : 0
        };
    }

    // Execute only predefined and permitted tools
    private async Task<string> ExecuteLoanToolAsync(
        int userId,
        GroqToolCallDto toolCall,
        CancellationToken cancellationToken)
    {
        var allowedTools = new[]
        {
            "GetLoanApplications",
            "GetMyLoans",
            "GetRepaymentSchedule"
        };

        if (!allowedTools.Contains(toolCall.Name))
        {
            _logger.LogWarning(
                "AI Agent requested a tool that is not allowed.");

            throw new InvalidOperationException(
                "The requested AI tool is not allowed.");
        }

        if (string.IsNullOrWhiteSpace(toolCall.Id))
        {
            throw new InvalidOperationException(
                "Invalid tool call ID.");
        }

        _logger.LogInformation(
            "AI Agent executing tool {ToolName}.",
            toolCall.Name);

        try
        {
            var result = await _aiLoanToolService.ExecuteAsync(
                userId,
                toolCall.Name,
                toolCall.ArgumentsJson,
                cancellationToken);

            _logger.LogInformation(
                "AI Agent successfully completed tool {ToolName}.",
                toolCall.Name);

            return result;
        }
        catch (UnauthorizedAccessException)
        {
            _logger.LogWarning(
                "AI Agent tool {ToolName} was denied access.",
                toolCall.Name);

            return "Access denied. The authenticated user is not authorized to access this information.";
        }
        catch (ArgumentException)
        {
            _logger.LogWarning(
                "AI Agent tool {ToolName} received invalid arguments.",
                toolCall.Name);

            return "Invalid tool arguments. Please provide valid information.";
        }
        catch (JsonException)
        {
            _logger.LogWarning(
                "AI Agent tool {ToolName} received invalid JSON arguments.",
                toolCall.Name);

            return "Invalid tool arguments. Please provide valid JSON arguments.";
        }
        catch (Exception ex)
        {
            _logger.LogError(
                ex,
                "AI Agent tool {ToolName} failed unexpectedly.",
                toolCall.Name);

            throw;
        }
    }

    // Groq tool definitions
    private static object[] GetLoanTools()
    {
        return new object[]
        {
            new
            {
                type = "function",
                function = new
                {
                    name = "GetLoanApplications",
                    description = "Get loan applications accessible to the authenticated user.",
                    parameters = new
                    {
                        type = "object",
                        properties = new { },
                        required = Array.Empty<string>()
                    }
                }
            },

            new
            {
                type = "function",
                function = new
                {
                    name = "GetMyLoans",
                    description = "Get loans accessible to the authenticated user, including loan status and outstanding balance.",
                    parameters = new
                    {
                        type = "object",
                        properties = new { },
                        required = Array.Empty<string>()
                    }
                }
            },

            new
            {
                type = "function",
                function = new
                {
                    name = "GetRepaymentSchedule",
                    description = "Get the repayment schedule for a specific loan. Requires a valid loan ID.",
                    parameters = new
                    {
                        type = "object",
                        properties = new
                        {
                            loanId = new
                            {
                                type = "integer",
                                description = "The ID of the loan."
                            }
                        },
                        required = new[] { "loanId" }
                    }
                }
            }
        };
    }

    private string GetModel()
    {
        var model = _configuration["AI:Groq:Model"];

        if (string.IsNullOrWhiteSpace(model))
        {
            throw new InvalidOperationException(
                "Groq model configuration is missing.");
        }

        return model;
    }
}
