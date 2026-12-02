using System.Text.Json;
using LMS.Application.DTO.AI;
using LMS.Application.Repositories.Interfaces;
using LMS.Application.Services.Interfaces;
using LMS.Domain.Entities;

namespace LMS.Infrastructure.BusinessLogic;

public class AILoanAnalysisService : IAILoanAnalysisService
{
    private const string FeatureKey = "LOAN_ANALYSIS";
    private const string PromptKey = "LOAN_APPLICATION_ANALYSIS";

    private readonly ILmsAIDataRepository _aiDataRepository;
    private readonly IAIAnalysisResultRepository _analysisRepository;
    private readonly IAIPromptRepository _promptRepository;
    private readonly IGroqClientService _groqClient;
    private readonly IAITokenUsageService _tokenUsageService;
    private readonly IReportRepository _reportRepository;
    private readonly IAuditLogService _auditLogService;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public AILoanAnalysisService(
        ILmsAIDataRepository aiDataRepository,
        IAIAnalysisResultRepository analysisRepository,
        IAIPromptRepository promptRepository,
        IGroqClientService groqClient,
        IAITokenUsageService tokenUsageService,
        IReportRepository reportRepository,
        IAuditLogService auditLogService)
    {
        _aiDataRepository = aiDataRepository;
        _analysisRepository = analysisRepository;
        _promptRepository = promptRepository;
        _groqClient = groqClient;
        _tokenUsageService = tokenUsageService;
        _reportRepository = reportRepository;
        _auditLogService = auditLogService;
    }

    public async Task<AIAnalysisResponseDto> AnalyzeLoanApplicationAsync(int userId, int loanApplicationId)
    {
        // 1. Fetch role-filtered real SQL Server application context
        var context = await _aiDataRepository.GetLoanApplicationContextForAnalysisAsync(userId, loanApplicationId);

        // 2. Load active prompt from database
        var prompt = await _promptRepository.GetByKeyAsync(PromptKey);
        if (prompt == null)
            throw new InvalidOperationException($"Active AI prompt '{PromptKey}' was not found in database.");

        var appJson = JsonSerializer.Serialize(context);

        var messages = new List<GroqChatMessage>
        {
            new()
            {
                Role = "system",
                Content = prompt.PromptText + "\nStrictly never fabricate financial figures or make automatic approval/rejection decisions."
            },
            new()
            {
                Role = "user",
                Content = $$"""
                Analyze this actual LMS Loan Application payload from SQL Server:

                {{appJson}}

                Return strictly valid JSON with these exact keys:
                {
                  "applicationOverview": "Concise factual overview citing ApplicationNumber, applicant, loan type, requested amount, term, and status.",
                  "financialAssessment": "Assessment of requested amount vs product limits, estimated monthly EMI, interest rate, and applicant existing loan exposure.",
                  "riskFactors": [
                    "Specific underwriting or credit risk factor observed from the data"
                  ],
                  "missingInformation": [
                    "Specific missing/unverified document, guarantor gap, or incomplete data field"
                  ],
                  "recommendations": [
                    "Practical next verification or underwriting step for the officer/manager (no auto-decision)"
                  ],
                  "overallRiskLevel": "Low, Medium, or High"
                }
                """
            }
        };

        GroqCompletionResult completion;
        try
        {
            completion = await _groqClient.SendChatCompletionAsync(messages, temperature: 0.2, jsonMode: true);
        }
        catch (Exception ex)
        {
            await _tokenUsageService.RecordUsageAsync(
                userId, FeatureKey, "groq", 0, 0, 0, null, isSuccess: false, errorMessage: ex.Message[..Math.Min(ex.Message.Length, 450)]);
            throw;
        }

        // Record actual token usage ONLY when Groq succeeds and returns usage metadata
        if (completion.HasUsage)
        {
            await _tokenUsageService.RecordUsageAsync(
                userId,
                FeatureKey,
                completion.ModelName,
                completion.InputTokens,
                completion.OutputTokens,
                completion.TotalTokens,
                conversationId: null,
                isSuccess: true);
        }

        var parsed = JsonSerializer.Deserialize<ParsedLoanAnalysis>(completion.Content, JsonOptions)
            ?? throw new InvalidOperationException("Unable to parse structured AI Loan Analysis response.");

        var normalizedRisk = NormalizeRiskLevel(parsed.OverallRiskLevel);

        var entity = new AIAnalysisResult
        {
            LoanApplicationId = loanApplicationId,
            AnalyzedByUserId = userId,
            ApplicationOverview = parsed.ApplicationOverview,
            FinancialAssessment = parsed.FinancialAssessment,
            RiskFactors = JsonSerializer.Serialize(parsed.RiskFactors ?? new()),
            MissingInformation = JsonSerializer.Serialize(parsed.MissingInformation ?? new()),
            Recommendations = JsonSerializer.Serialize(parsed.Recommendations ?? new()),
            OverallRiskLevel = normalizedRisk,
            ModelName = completion.ModelName,
            GeneratedAt = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow,
            CreatedBy = userId
        };

        await _analysisRepository.AddAsync(entity);
        await _analysisRepository.SaveChangesAsync();

        await _auditLogService.LogAsync(
            userId,
            "AI_LOAN_ANALYSIS",
            "LoanApplication",
            loanApplicationId,
            $"AI risk analysis ({normalizedRisk}) generated for application {context.ApplicationNumber}.");

        var saved = await _analysisRepository.GetByIdAsync(entity.Id) ?? entity;
        var dto = MapToDto(saved);
        dto.TotalTokensUsed = completion.HasUsage ? completion.TotalTokens : null;
        return dto;
    }

    public async Task<List<AIAnalysisResponseDto>> GetHistoryByApplicationAsync(int userId, int loanApplicationId)
    {
        // Enforce role-based access check first before reading history
        await _aiDataRepository.GetLoanApplicationContextForAnalysisAsync(userId, loanApplicationId);

        var items = await _analysisRepository.GetByLoanApplicationIdAsync(loanApplicationId);
        return items.Select(MapToDto).ToList();
    }

    public async Task<List<AIAnalysisResponseDto>> GetAccessibleAnalysesAsync(int userId)
    {
        var user = await _reportRepository.GetUserWithRoleAsync(userId);
        if (user == null)
            throw new UnauthorizedAccessException("User not found or inactive.");

        var roleKey = user.Role.Key.ToUpperInvariant();
        if (roleKey == "CUSTOMER")
            throw new UnauthorizedAccessException("Customers cannot access internal AI Loan Analysis records.");

        int? officerScope = (roleKey == "OFFICER" || roleKey == "LOAN_OFFICER") ? userId : null;
        var items = await _analysisRepository.GetRecentAsync(officerScope, take: 30);
        return items.Select(MapToDto).ToList();
    }

    private static AIAnalysisResponseDto MapToDto(AIAnalysisResult entity)
    {
        return new AIAnalysisResponseDto
        {
            Id = entity.Id,
            LoanApplicationId = entity.LoanApplicationId,
            ApplicationNumber = entity.LoanApplication?.ApplicationNumber ?? $"LA-{entity.LoanApplicationId}",
            ApplicantName = entity.LoanApplication?.ApplicantUser?.FullName ?? "Unknown",
            LoanTypeName = entity.LoanApplication?.LoanType?.Name ?? "N/A",
            RequestedAmount = entity.LoanApplication?.RequestedAmount ?? 0,
            RequestedTermMonths = entity.LoanApplication?.RequestedTermMonths ?? 0,
            ApplicationStatus = entity.LoanApplication?.Status?.Name ?? "Unknown",
            ApplicationOverview = entity.ApplicationOverview,
            FinancialAssessment = entity.FinancialAssessment,
            RiskFactors = DeserializeList(entity.RiskFactors),
            MissingInformation = DeserializeList(entity.MissingInformation),
            Recommendations = DeserializeList(entity.Recommendations),
            OverallRiskLevel = entity.OverallRiskLevel,
            ModelName = entity.ModelName,
            AnalyzedByName = entity.AnalyzedByUser?.FullName,
            GeneratedAt = entity.GeneratedAt
        };
    }

    private static List<string> DeserializeList(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new();
        try
        {
            return JsonSerializer.Deserialize<List<string>>(json, JsonOptions) ?? new();
        }
        catch
        {
            return new List<string> { json };
        }
    }

    private static string NormalizeRiskLevel(string? raw)
    {
        var text = (raw ?? "Medium").Trim();
        if (text.Contains("High", StringComparison.OrdinalIgnoreCase)) return "High";
        if (text.Contains("Low", StringComparison.OrdinalIgnoreCase)) return "Low";
        return "Medium";
    }

    private sealed class ParsedLoanAnalysis
    {
        public string ApplicationOverview { get; set; } = string.Empty;
        public string FinancialAssessment { get; set; } = string.Empty;
        public List<string>? RiskFactors { get; set; }
        public List<string>? MissingInformation { get; set; }
        public List<string>? Recommendations { get; set; }
        public string OverallRiskLevel { get; set; } = "Medium";
    }
}
