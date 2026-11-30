using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using LMS.Application.DTO.Chatbot;
using LMS.Application.Repositories.Interfaces;
using LMS.Application.Services.Interfaces;
using LMS.Domain.Entities;
using LMS.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace LMS.Infrastructure.BusinessLogic;

public class ChatbotService : IChatbotService
{
    private readonly IChatMessageRepository _chatRepository;
    private readonly ApplicationDbContext _context;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly IRagService _ragService;

    public ChatbotService(
        IChatMessageRepository chatRepository,
        ApplicationDbContext context,
        IHttpClientFactory httpClientFactory,
        IConfiguration configuration,
        IRagService ragService)
    {
        _chatRepository = chatRepository;
        _context = context;
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _ragService = ragService;
    }

    public async Task<ChatMessageResponseDto> SendMessageAsync(int? userId, SendChatMessageDto dto)
    {
        var sessionId = string.IsNullOrWhiteSpace(dto.SessionId)
            ? Guid.NewGuid().ToString("N")
            : dto.SessionId.Trim();

        var userMessageText = dto.Message.Trim();

        // 1. Save user's message
        var userMsgEntity = new ChatMessage
        {
            SessionId = sessionId,
            UserId = userId,
            Role = "user",
            Message = userMessageText,
            Timestamp = DateTime.UtcNow
        };
        await _chatRepository.AddAsync(userMsgEntity);

        // 2. Load previous session messages for conversational context
        var history = await _chatRepository.GetBySessionIdAsync(sessionId);

        // 3. Load active loan schemes from database for accurate banking context
        var loanTypes = await _context.LoanTypes
            .AsNoTracking()
            .Where(t => t.IsActive && !t.IsDeleted)
            .Select(t => new
            {
                t.Name,
                t.InterestRate,
                t.MinAmount,
                t.MaxAmount,
                t.MinTermMonths,
                t.MaxTermMonths,
                t.RequiresGuarantor,
                t.Description
            })
            .ToListAsync();

        // 4. RAG: Retrieve top relevant bank policy knowledge chunks based on query tokens
        var retrievedChunks = await _ragService.RetrieveRelevantChunksAsync(userMessageText, topK: 3);

        string assistantReply = string.Empty;

        // 5. Check Groq API configuration
        var apiKey = _configuration["Groq:ApiKey"];
        var baseUrl = _configuration["Groq:BaseUrl"] ?? "https://api.groq.com/openai/v1/";
        var model = _configuration["Groq:Model"] ?? "llama-3.3-70b-versatile";

        if (!string.IsNullOrWhiteSpace(apiKey) && !apiKey.StartsWith("your-") && apiKey.Length > 10)
        {
            try
            {
                var systemPrompt = _ragService.BuildAugmentedSystemPrompt(userMessageText, loanTypes, retrievedChunks);

                var messagesPayload = new List<object>
                {
                    new { role = "system", content = systemPrompt }
                };

                // Add recent history messages (up to last 10 messages)
                var recentHistory = history.TakeLast(10).ToList();
                foreach (var h in recentHistory)
                {
                    messagesPayload.Add(new
                    {
                        role = h.Role == "assistant" ? "assistant" : "user",
                        content = h.Message
                    });
                }

                var client = _httpClientFactory.CreateClient();
                var endpoint = new Uri(
                    new Uri(baseUrl.EndsWith("/") ? baseUrl : baseUrl + "/"),
                    "chat/completions");

                using var request = new HttpRequestMessage(HttpMethod.Post, endpoint);
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
                request.Content = JsonContent.Create(new
                {
                    model = model,
                    temperature = 0.5,
                    messages = messagesPayload
                });

                using var response = await client.SendAsync(request);
                var content = await response.Content.ReadAsStringAsync();

                if (response.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(content);
                    assistantReply = doc.RootElement
                        .GetProperty("choices")[0]
                        .GetProperty("message")
                        .GetProperty("content")
                        .GetString() ?? string.Empty;
                }
            }
            catch
            {
                // Fallback gracefully if network / API provider issue
                assistantReply = string.Empty;
            }
        }

        // 6. Intelligent RAG Banking Conversational Fallback if Groq API key is not configured or offline
        if (string.IsNullOrWhiteSpace(assistantReply))
        {
            assistantReply = GenerateIntelligentRagBankingResponse(userMessageText, loanTypes, retrievedChunks);
        }

        // 7. Save assistant reply in database
        var assistantMsgEntity = new ChatMessage
        {
            SessionId = sessionId,
            UserId = userId,
            Role = "assistant",
            Message = assistantReply,
            Timestamp = DateTime.UtcNow
        };
        await _chatRepository.AddAsync(assistantMsgEntity);

        return new ChatMessageResponseDto
        {
            Id = assistantMsgEntity.Id,
            SessionId = sessionId,
            Role = "assistant",
            Message = assistantReply,
            Timestamp = assistantMsgEntity.Timestamp
        };
    }

    public async Task<ChatHistoryResponseDto> GetHistoryAsync(string sessionId)
    {
        var messages = await _chatRepository.GetBySessionIdAsync(sessionId);

        return new ChatHistoryResponseDto
        {
            SessionId = sessionId,
            Messages = messages.Select(m => new ChatMessageResponseDto
            {
                Id = m.Id,
                SessionId = m.SessionId,
                Role = m.Role,
                Message = m.Message,
                Timestamp = m.Timestamp
            }).ToList()
        };
    }

    public async Task<bool> ClearHistoryAsync(string sessionId)
    {
        await _chatRepository.ClearSessionAsync(sessionId);
        return true;
    }

    private static string GenerateIntelligentRagBankingResponse(string input, IEnumerable<dynamic> loanTypes, List<KnowledgeChunkDto> retrievedChunks)
    {
        var text = (input ?? "").ToLowerInvariant();

        // 1. Inquiries about available loans & schemes
        if (text.Contains("loan type") || text.Contains("products") || text.Contains("what loan") || text.Contains("which loan") || text.Contains("options") || text.Contains("schemes"))
        {
            var list = string.Join("\n", loanTypes.Select(t =>
                $"• **{t.Name}**: {t.InterestRate}% annual interest | PKR {t.MinAmount:N0} – {t.MaxAmount:N0} | Up to {t.MaxTermMonths} months tenure"));

            return $"Here are our available loan schemes at LMS Capital Banking:\n\n{list}\n\nWould you like an estimated monthly installment calculation for one of these options?";
        }

        // 2. Interest rate queries
        if (text.Contains("interest") || text.Contains("rate") || text.Contains("markup"))
        {
            var rates = string.Join("\n", loanTypes.Select(t =>
                $"• **{t.Name}**: {t.InterestRate}% per annum (Fixed Reducing Balance)"));

            return $"Our competitive annual interest rates are:\n\n{rates}\n\nAll rates are fully disclosed with zero hidden origination charges. Amortization is computed using the reducing balance method.";
        }

        // 3. Grace period, penalties & late fees (Specific RAG chunk match)
        var repaymentChunk = retrievedChunks.FirstOrDefault(c => c.Category == "Repayment" && (c.Title.Contains("Grace") || c.Title.Contains("Penalty")));
        if (repaymentChunk != null && (text.Contains("penalty") || text.Contains("grace") || text.Contains("late") || text.Contains("surcharge") || text.Contains("missed")))
        {
            return $"""
            **LMS Repayment & Grace Period Policy**
            *(Source: {repaymentChunk.SourceReference})*

            • **Statutory Grace Period:** Borrowers receive a mandatory **seven (7) calendar days** grace period from the monthly installment due date without any penalty.
            • **Late Penalty Surcharge:** Any installment remaining unpaid past the 7-day grace period automatically incurs an overdue surcharge fee of **2.0% per month** calculated on the unpaid balance until settled.
            • **Default Delinquency Clause:** Delinquency exceeding sixty (60) days (2 consecutive missed billing cycles) constitutes an Event of Default, entitling the bank to accelerate the full facility balance.
            """;
        }

        // 4. Prepayment & Foreclosure (Specific RAG chunk match)
        var prepayChunk = retrievedChunks.FirstOrDefault(c => c.Title.Contains("Prepayment") || c.Title.Contains("Early"));
        if (prepayChunk != null && (text.Contains("prepay") || text.Contains("early") || text.Contains("foreclose") || text.Contains("payoff") || text.Contains("closing loan")))
        {
            return $"""
            **Early Prepayment & Loan Foreclosure Policy**
            *(Source: {prepayChunk.SourceReference})*

            • **Partial Prepayment:** Allowed at any time after servicing at least six (6) consecutive monthly installments. Extra amounts directly reduce your principal balance.
            • **Full Early Settlement:** A nominal 1.5% settlement fee applies to the remaining principal for Personal and Business Loans.
            • **Education Loans:** Enjoy **0% early repayment fee** (full settlement allowed anytime without penalty).
            • **No-Objection Certificate (NOC):** Issued within 3 business days of final settlement.
            """;
        }

        // 5. Guarantor rules & liability (Specific RAG chunk match)
        var guarantorChunk = retrievedChunks.FirstOrDefault(c => c.Category == "Guarantor");
        if (guarantorChunk != null && (text.Contains("guarantor") || text.Contains("guarantee") || text.Contains("co-signer") || text.Contains("co-borrower")))
        {
            return $"""
            **Guarantor Policy & Requirements**
            *(Source: {guarantorChunk.SourceReference})*

            • **When Mandatory:** Required for all Business Loans over PKR 500,000 and unsecured Personal Loans over PKR 250,000.
            • **Guarantor Criteria:** Must be a Pakistani citizen aged 21–60 with verified monthly income exceeding PKR 50,000 and a clean credit bureau standing.
            • **Legal Undertaking:** The guarantor executes a joint & several deed of guarantee, becoming legally liable for loan settlement in the event of primary borrower default.
            """;
        }

        // 6. Eligibility & DTI Standards (Specific RAG chunk match)
        var eligChunk = retrievedChunks.FirstOrDefault(c => c.Category == "Eligibility");
        if (eligChunk != null && (text.Contains("eligib") || text.Contains("criteria") || text.Contains("qualify") || text.Contains("income") || text.Contains("salary") || text.Contains("age") || text.Contains("dti")))
        {
            return $"""
            **Borrower Eligibility Standards**
            *(Source: {eligChunk.SourceReference})*

            • **Age Requirement:** 21 to 65 years old at the time of loan maturity.
            • **Minimum Income:** PKR 35,000/month for salaried employees; PKR 75,000/month for business owners.
            • **Debt-to-Income (DTI) Cap:** Maximum **45%** of verifiable net monthly disposable income.
            • **Credit History:** Clean credit record with no defaults, write-offs, or 60+ days overdue payments in the last 24 months.
            • **Experience:** Minimum 1 year continuous employment (salaried) or 2 years business track record.
            """;
        }

        // 7. Document checklist (Specific RAG chunk match)
        var docChunk = retrievedChunks.FirstOrDefault(c => c.Category == "Documentation");
        if (docChunk != null && (text.Contains("document") || text.Contains("paper") || text.Contains("cnic") || text.Contains("upload") || text.Contains("statement") || text.Contains("slip")))
        {
            return $"""
            **Mandatory Loan Documentation Checklist**
            *(Source: {docChunk.SourceReference})*

            1. **National Identity:** Valid CNIC / Smart Card copy (both sides).
            2. **Proof of Income:**
               - **Salaried:** Last 3 months payslips + 6 months stamped bank account statements.
               - **Business:** NTN certificate + 12 months verified commercial bank statements + tax return.
            3. **Address Verification:** Utility bill (Electricity/Gas/Water) from the last 3 months.
            4. **Guarantor Dossier:** Guarantor CNIC copy and recent pay slip or business proof (when applicable).
            """;
        }

        // 8. Amortization & Installment Formula (Specific RAG chunk match)
        var mathChunk = retrievedChunks.FirstOrDefault(c => c.Category == "Calculation");
        if (mathChunk != null && (text.Contains("formula") || text.Contains("calculate") || text.Contains("emi") || text.Contains("how is emi")))
        {
            return $"""
            **Amortization & EMI Calculation Formula**
            *(Source: {mathChunk.SourceReference})*

            Monthly Installments are calculated using the standard reducing balance amortization formula:
            **EMI = [P * r * (1 + r)^n] / [(1 + r)^n - 1]**

            • **P** = Sanctioned Principal Loan Amount (PKR)
            • **r** = Monthly Interest Rate (Annual Rate ÷ 12 ÷ 100)
            • **n** = Tenure in Months

            *Example: A PKR 300,000 loan at 12.5% for 24 months yields an estimated installment of ~PKR 14,192/month.*
            """;
        }

        // 9. Application Workflow Steps
        if (text.Contains("how to apply") || text.Contains("apply") || text.Contains("process") || text.Contains("steps") || text.Contains("how long"))
        {
            return """
            **How to Apply for an LMS Loan in 4 Simple Steps:**

            1. **Estimate:** Test amounts and tenures on our **Loan Calculator** on the home page.
            2. **Submit Online:** Log in or register as a Customer and complete the 5-minute application form.
            3. **Upload Files:** Attach your CNIC, latest 3-month salary slips, and 6-month bank statement.
            4. **Underwriting & Disbursement:** Your assigned loan officer verifies the file, and once approved, funds are disbursed directly to your bank account within 2-3 business days.
            """;
        }

        // 10. Greetings
        if (text.Contains("hi") || text.Contains("hello") || text.Contains("hey") || text.Contains("salam") || text.Contains("morning") || text.Contains("evening"))
        {
            return "Hello! 👋 Welcome to **LMS Capital Banking**. I am your AI Banking Copilot, powered by our Retrieval-Augmented Generation (RAG) banking knowledge base. How can I help you with loan schemes, interest rates, eligibility rules, or EMI estimates today?";
        }

        // 11. Fallback with RAG top chunk highlight
        var topDoc = retrievedChunks.FirstOrDefault();
        string topDocContext = topDoc != null
            ? $"\n\n*Related Banking Policy ({topDoc.SourceReference}):*\n{topDoc.Content.Split('\n').FirstOrDefault()}"
            : "";

        return $"""
        I am your AI Banking Copilot for LMS Capital Banking. I can answer questions grounded in our official credit policies and live loan schemes:

        • **Available Loan Schemes:** Personal, Home, Business, and Education loans.
        • **Eligibility & DTI Rules:** Minimum income, age caps, and debt-to-income limits.
        • **Repayment & Penalties:** 7-day grace period, 2.0% late surcharge, and prepayment terms.
        • **Required Documents:** CNIC, salary slips, bank statements, and guarantor guidelines.
        {topDocContext}

        What specific question can I assist you with?
        """;
    }
}
