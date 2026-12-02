using System.Text.Json;
using LMS.Application.DTO.AI;
using LMS.Application.Repositories.Interfaces;
using LMS.Application.Services.Interfaces;
using LMS.Domain.Entities;

namespace LMS.Infrastructure.BusinessLogic;

public class AILoanAssistantService : IAILoanAssistantService
{
    private const string FeatureKey = "LOAN_ASSISTANT";
    private const string PromptKey = "LOAN_ASSISTANT";
    private const int ContextHistoryLimit = 12;

    private readonly ILmsAIDataRepository _aiDataRepository;
    private readonly IAIConversationRepository _conversationRepository;
    private readonly IAIPromptRepository _promptRepository;
    private readonly IGroqClientService _groqClient;
    private readonly IAITokenUsageService _tokenUsageService;
    private readonly IReportRepository _reportRepository;
    private readonly IAuditLogService _auditLogService;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public AILoanAssistantService(
        ILmsAIDataRepository aiDataRepository,
        IAIConversationRepository conversationRepository,
        IAIPromptRepository promptRepository,
        IGroqClientService groqClient,
        IAITokenUsageService tokenUsageService,
        IReportRepository reportRepository,
        IAuditLogService auditLogService)
    {
        _aiDataRepository = aiDataRepository;
        _conversationRepository = conversationRepository;
        _promptRepository = promptRepository;
        _groqClient = groqClient;
        _tokenUsageService = tokenUsageService;
        _reportRepository = reportRepository;
        _auditLogService = auditLogService;
    }

    private async Task EnsureInternalEmployeeAsync(int userId)
    {
        var user = await _reportRepository.GetUserWithRoleAsync(userId);
        if (user == null)
            throw new UnauthorizedAccessException("User not found or inactive.");

        if (string.Equals(user.Role.Key, "CUSTOMER", StringComparison.OrdinalIgnoreCase))
            throw new UnauthorizedAccessException("AI Loan Assistant is restricted to internal LMS employees.");
    }

    public async Task<List<ConversationDto>> GetUserConversationsAsync(int userId)
    {
        await EnsureInternalEmployeeAsync(userId);

        var list = await _conversationRepository.GetUserConversationsAsync(userId);
        return list.Select(c => new ConversationDto
        {
            Id = c.Id,
            UserId = c.UserId,
            Title = c.Title,
            FeatureKey = c.FeatureKey,
            MessageCount = c.Messages.Count,
            CreatedAt = c.CreatedAt,
            UpdatedAt = c.UpdatedAt
        }).ToList();
    }

    public async Task<ConversationDto> CreateConversationAsync(int userId, CreateConversationDto? dto = null)
    {
        await EnsureInternalEmployeeAsync(userId);

        var title = string.IsNullOrWhiteSpace(dto?.Title)
            ? "New Conversation"
            : dto.Title.Trim();

        if (title.Length > 180)
            title = title[..180];

        var conv = new AIConversation
        {
            UserId = userId,
            Title = title,
            FeatureKey = PromptKey,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
            CreatedBy = userId
        };

        await _conversationRepository.CreateConversationAsync(conv);

        return new ConversationDto
        {
            Id = conv.Id,
            UserId = conv.UserId,
            Title = conv.Title,
            FeatureKey = conv.FeatureKey,
            MessageCount = 0,
            CreatedAt = conv.CreatedAt,
            UpdatedAt = conv.UpdatedAt
        };
    }

    public async Task<List<ChatMessageDto>> GetConversationMessagesAsync(int userId, int conversationId)
    {
        await EnsureInternalEmployeeAsync(userId);

        var conv = await _conversationRepository.GetUserConversationByIdAsync(conversationId, userId);
        if (conv == null)
            throw new KeyNotFoundException("Conversation not found or you do not have access to it.");

        var msgs = await _conversationRepository.GetConversationMessagesAsync(conversationId);
        return msgs.Select(MapMessageDto).ToList();
    }

    public async Task<ConversationDto> RenameConversationAsync(int userId, int conversationId, RenameConversationDto dto)
    {
        await EnsureInternalEmployeeAsync(userId);

        if (string.IsNullOrWhiteSpace(dto?.Title))
            throw new InvalidOperationException("Conversation title cannot be empty.");

        var conv = await _conversationRepository.GetUserConversationByIdAsync(conversationId, userId);
        if (conv == null)
            throw new KeyNotFoundException("Conversation not found or you do not have access to it.");

        conv.Title = dto.Title.Trim().Length > 180 ? dto.Title.Trim()[..180] : dto.Title.Trim();
        conv.UpdatedAt = DateTime.UtcNow;
        conv.UpdatedBy = userId;

        await _conversationRepository.UpdateConversationAsync(conv);
        await _conversationRepository.SaveChangesAsync();

        var msgs = await _conversationRepository.GetConversationMessagesAsync(conversationId);

        return new ConversationDto
        {
            Id = conv.Id,
            UserId = conv.UserId,
            Title = conv.Title,
            FeatureKey = conv.FeatureKey,
            MessageCount = msgs.Count,
            CreatedAt = conv.CreatedAt,
            UpdatedAt = conv.UpdatedAt
        };
    }

    public async Task<bool> DeleteConversationAsync(int userId, int conversationId)
    {
        await EnsureInternalEmployeeAsync(userId);

        var conv = await _conversationRepository.GetUserConversationByIdAsync(conversationId, userId);
        if (conv == null)
            return false;

        conv.IsDeleted = true;
        conv.UpdatedAt = DateTime.UtcNow;
        conv.UpdatedBy = userId;

        await _conversationRepository.UpdateConversationAsync(conv);
        await _conversationRepository.SaveChangesAsync();
        return true;
    }

    public async Task<AssistantReplyResponseDto> AskAssistantAsync(int userId, SendAssistantMessageDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Question))
            throw new InvalidOperationException("Question cannot be empty.");

        var questionText = dto.Question.Trim();

        // 1. Validate employee role & query strictly role-filtered SQL Server database context
        var dbContext = await _aiDataRepository.QueryRoleScopedLmsDataForAssistantAsync(userId, questionText);

        var prompt = await _promptRepository.GetByKeyAsync(PromptKey);
        if (prompt == null)
            throw new InvalidOperationException($"Active AI prompt '{PromptKey}' was not found in database.");

        // 2. Get or create isolated user conversation
        AIConversation? conversation = null;
        if (dto.ConversationId.HasValue && dto.ConversationId.Value > 0)
        {
            conversation = await _conversationRepository.GetUserConversationByIdAsync(dto.ConversationId.Value, userId);
            if (conversation == null)
                throw new KeyNotFoundException("Conversation not found or access denied.");
        }
        else
        {
            var autoTitle = questionText.Length > 60 ? questionText[..60] + "..." : questionText;
            conversation = new AIConversation
            {
                UserId = userId,
                Title = autoTitle,
                FeatureKey = PromptKey,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
                CreatedBy = userId
            };
            await _conversationRepository.CreateConversationAsync(conversation);
        }

        // Update auto-title if conversation was created blank ("New Conversation")
        if (string.Equals(conversation.Title, "New Conversation", StringComparison.OrdinalIgnoreCase))
        {
            conversation.Title = questionText.Length > 60 ? questionText[..60] + "..." : questionText;
        }

        // 3. Load latest 12 historical messages BEFORE adding the new message (sliding context window)
        var recentHistory = await _conversationRepository.GetRecentContextMessagesAsync(conversation.Id, ContextHistoryLimit);

        // 4. Permanently save the User's message in SQL Server
        var savedUserMsg = await _conversationRepository.AddMessageAsync(new AIChatMessage
        {
            ConversationId = conversation.Id,
            Role = "User",
            Message = questionText,
            CreatedAt = DateTime.UtcNow,
            CreatedBy = userId
        });

        var dbContextJson = JsonSerializer.Serialize(dbContext);
        var messages = new List<GroqChatMessage>
        {
            new()
            {
                Role = "system",
                Content = $"""
                {prompt.PromptText}

                STRICT DATA RULES:
                - Answer ONLY using the live LMS SQL Server Database Context below.
                - Never invent loan numbers, borrowers, balances, or counts.
                - If requested information is absent in the context, state clearly that it could not be found in your authorized LMS scope.

                === LIVE ROLE-SCOPED LMS SQL DATABASE CONTEXT ===
                Authenticated Employee: {dbContext.EmployeeName} ({dbContext.EmployeeRole})
                Authorized Scope: {dbContext.DataScope}
                Snapshot Timestamp (UTC): {dbContext.QueriedAtUtc:yyyy-MM-dd HH:mm:ss}

                {dbContextJson}
                """
            }
        };

        foreach (var h in recentHistory)
        {
            messages.Add(new GroqChatMessage
            {
                Role = string.Equals(h.Role, "Assistant", StringComparison.OrdinalIgnoreCase) ? "assistant" : "user",
                Content = h.Message
            });
        }

        messages.Add(new GroqChatMessage
        {
            Role = "user",
            Content = $$"""
            Employee Question: {{questionText}}

            Return strictly valid JSON with these exact keys:
            {
              "answer": "Accurate natural-language answer grounded strictly in the live LMS SQL database context.",
              "keyMetricsCited": [
                "Exact metric or reference cited (e.g. Active Loans: 4 | Outstanding: PKR 490,114.62)"
              ],
              "suggestedFollowUps": [
                "Helpful follow-up question for the employee"
              ]
            }
            """
        });

        GroqCompletionResult completion;
        try
        {
            completion = await _groqClient.SendChatCompletionAsync(messages, temperature: 0.2, jsonMode: true);
        }
        catch (Exception ex)
        {
            await _tokenUsageService.RecordUsageAsync(
                userId, FeatureKey, "groq", 0, 0, 0, conversation.Id, isSuccess: false, errorMessage: ex.Message[..Math.Min(ex.Message.Length, 450)]);
            throw;
        }

        if (completion.HasUsage)
        {
            await _tokenUsageService.RecordUsageAsync(
                userId,
                FeatureKey,
                completion.ModelName,
                completion.InputTokens,
                completion.OutputTokens,
                completion.TotalTokens,
                conversation.Id,
                isSuccess: true);
        }

        var parsed = JsonSerializer.Deserialize<ParsedAssistantReply>(completion.Content, JsonOptions)
            ?? throw new InvalidOperationException("Unable to parse structured AI Loan Assistant response.");

        // 5. Permanently save the Assistant's response in SQL Server
        var savedAssistantMsg = await _conversationRepository.AddMessageAsync(new AIChatMessage
        {
            ConversationId = conversation.Id,
            Role = "Assistant",
            Message = parsed.Answer,
            ModelName = completion.ModelName,
            CreatedAt = DateTime.UtcNow,
            CreatedBy = userId
        });

        conversation.UpdatedAt = DateTime.UtcNow;
        conversation.UpdatedBy = userId;
        await _conversationRepository.UpdateConversationAsync(conversation);
        await _conversationRepository.SaveChangesAsync();

        await _auditLogService.LogAsync(
            userId,
            "AI_LOAN_ASSISTANT",
            "AIConversation",
            conversation.Id,
            $"Employee asked AI Loan Assistant (Conv #{conversation.Id}): \"{questionText}\"");

        return new AssistantReplyResponseDto
        {
            ConversationId = conversation.Id,
            ConversationTitle = conversation.Title,
            UserMessage = MapMessageDto(savedUserMsg),
            AssistantMessage = MapMessageDto(savedAssistantMsg),
            KeyMetricsCited = parsed.KeyMetricsCited ?? new(),
            SuggestedFollowUps = parsed.SuggestedFollowUps ?? new(),
            DataScope = dbContext.DataScope,
            ContextMessagesSentCount = recentHistory.Count + 1,
            TotalTokensUsed = completion.HasUsage ? completion.TotalTokens : null
        };
    }

    private static ChatMessageDto MapMessageDto(AIChatMessage m)
    {
        return new ChatMessageDto
        {
            Id = m.Id,
            ConversationId = m.ConversationId,
            Role = m.Role,
            Message = m.Message,
            ModelName = m.ModelName,
            CreatedAt = m.CreatedAt
        };
    }

    private sealed class ParsedAssistantReply
    {
        public string Answer { get; set; } = string.Empty;
        public List<string>? KeyMetricsCited { get; set; }
        public List<string>? SuggestedFollowUps { get; set; }
    }
}
