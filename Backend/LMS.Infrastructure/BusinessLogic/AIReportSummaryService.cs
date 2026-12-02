using System.Text.Json;
using LMS.Application.DTO.AI;
using LMS.Application.Repositories.Interfaces;
using LMS.Application.Services.Interfaces;

namespace LMS.Infrastructure.BusinessLogic;

public class AIReportSummaryService : IAIReportSummaryService
{
    private const string FeatureKey = "REPORT_SUMMARY";
    private const string PromptKey = "REPORT_SUMMARY";

    private readonly ILmsAIDataRepository _aiDataRepository;
    private readonly IAIPromptRepository _promptRepository;
    private readonly IGroqClientService _groqClient;
    private readonly IAITokenUsageService _tokenUsageService;
    private readonly IAuditLogService _auditLogService;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public AIReportSummaryService(
        ILmsAIDataRepository aiDataRepository,
        IAIPromptRepository promptRepository,
        IGroqClientService groqClient,
        IAITokenUsageService tokenUsageService,
        IAuditLogService auditLogService)
    {
        _aiDataRepository = aiDataRepository;
        _promptRepository = promptRepository;
        _groqClient = groqClient;
        _tokenUsageService = tokenUsageService;
        _auditLogService = auditLogService;
    }

    public async Task<AIReportSummaryResponseDto> SummarizeReportAsync(
        int userId,
        AIReportSummaryRequestDto request)
    {
        // 1. Load active prompt from database
        var prompt = await _promptRepository.GetByKeyAsync(PromptKey);
        if (prompt == null)
            throw new InvalidOperationException($"Active AI prompt '{PromptKey}' was not found in database.");

        // 2. Fetch role-filtered database report snapshot
        var snapshot = await _aiDataRepository.GetRoleScopedReportDataAsync(
            userId,
            request.ReportType,
            request.FromDate,
            request.ToDate,
            request.StatusKey,
            request.Search);

        // 3. Do NOT send empty datasets to Groq or invent fabricated financial results
        if (snapshot.TotalRecords == 0)
        {
            return new AIReportSummaryResponseDto
            {
                PromptKeyUsed = prompt.PromptKey,
                ReportType = snapshot.ReportType,
                ReportCategoryTitle = snapshot.ReportCategoryTitle,
                HasRecords = false,
                ExecutiveSummary = $"No records were found in SQL Server for '{snapshot.ReportCategoryTitle}' matching your selected filters and role scope ({snapshot.DataScope}).",
                ImportantStatistics = new List<string> { "Matching Database Records: 0" },
                KeyObservations = new List<string>(),
                PotentialRisks = new List<string>(),
                Recommendations = new List<string> { "Try widening your date range or clearing status/search filters." },
                ModelName = "N/A (No records matched)",
                TotalTokensUsed = 0,
                DataSnapshot = snapshot,
                GeneratedAt = DateTime.UtcNow
            };
        }

        var snapshotJson = JsonSerializer.Serialize(snapshot);
        var customFocusNote = string.IsNullOrWhiteSpace(request.CustomFocus)
            ? string.Empty
            : $"\nRequested Analytical Focus: {request.CustomFocus.Trim()}\n";

        var messages = new List<GroqChatMessage>
        {
            new()
            {
                Role = "system",
                Content = prompt.PromptText + "\nAll numerical figures MUST match the supplied SQL Server payload. Never invent statistics."
            },
            new()
            {
                Role = "user",
                Content = $$"""
                Summarize this real LMS report queried from SQL Server ({{snapshot.ReportCategoryTitle}}):
                {{customFocusNote}}

                DATABASE REPORT SNAPSHOT (PKR Currency):
                {{snapshotJson}}

                Return strictly valid JSON with these exact keys:
                {
                  "executiveSummary": "Clear executive narrative converting the database figures into actionable insight.",
                  "importantStatistics": [
                    "Key figure citing exact counts and PKR totals from the snapshot"
                  ],
                  "keyObservations": [
                    "Key trend or pattern directly visible in the records"
                  ],
                  "potentialRisks": [
                    "Credit, delinquency, or concentration risk observed in the dataset"
                  ],
                  "recommendations": [
                    "Practical management or operational action item"
                  ]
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

        var parsed = JsonSerializer.Deserialize<ParsedReportSummary>(completion.Content, JsonOptions)
            ?? throw new InvalidOperationException("Unable to parse structured AI Report Summary response.");

        await _auditLogService.LogAsync(
            userId,
            "AI_REPORT_SUMMARY",
            "Report",
            null,
            $"AI summarized '{snapshot.ReportCategoryTitle}' ({snapshot.TotalRecords} DB records).");

        return new AIReportSummaryResponseDto
        {
            PromptKeyUsed = prompt.PromptKey,
            ReportType = snapshot.ReportType,
            ReportCategoryTitle = snapshot.ReportCategoryTitle,
            HasRecords = true,
            ExecutiveSummary = parsed.ExecutiveSummary,
            ImportantStatistics = parsed.ImportantStatistics ?? new(),
            KeyObservations = parsed.KeyObservations ?? new(),
            PotentialRisks = parsed.PotentialRisks ?? new(),
            Recommendations = parsed.Recommendations ?? new(),
            ModelName = completion.ModelName,
            TotalTokensUsed = completion.HasUsage ? completion.TotalTokens : null,
            DataSnapshot = snapshot,
            GeneratedAt = DateTime.UtcNow
        };
    }

    private sealed class ParsedReportSummary
    {
        public string ExecutiveSummary { get; set; } = string.Empty;
        public List<string>? ImportantStatistics { get; set; }
        public List<string>? KeyObservations { get; set; }
        public List<string>? PotentialRisks { get; set; }
        public List<string>? Recommendations { get; set; }
    }
}
