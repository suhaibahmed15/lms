using LMS.Application.DTO.Chatbot;
using LMS.Application.Services.Interfaces;
using LMS.Domain.Entities;
using LMS.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LMS.Infrastructure.BusinessLogic;

public class RagService : IRagService
{
    private readonly ApplicationDbContext _context;

    // Common English stopwords to ignore during token scoring
    private static readonly HashSet<string> StopWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are", "aren't",
        "as", "at", "be", "because", "been", "before", "being", "below", "between", "both", "but", "by", "can",
        "can't", "cannot", "could", "couldn't", "did", "didn't", "do", "does", "doesn't", "doing", "don't",
        "down", "during", "each", "few", "for", "from", "further", "had", "hadn't", "has", "hasn't", "have",
        "haven't", "having", "he", "he'd", "he'll", "he's", "her", "here", "here's", "hers", "herself", "him",
        "himself", "his", "how", "how's", "i", "i'd", "i'll", "i'm", "i've", "if", "in", "into", "is", "isn't",
        "it", "it's", "its", "itself", "let's", "me", "more", "most", "mustn't", "my", "myself", "no", "nor",
        "not", "of", "off", "on", "once", "only", "or", "other", "ought", "our", "ours", "ourselves", "out",
        "over", "own", "same", "shan't", "she", "she'd", "she'll", "she's", "should", "shouldn't", "so", "some",
        "such", "than", "that", "that's", "the", "their", "theirs", "them", "themselves", "then", "there",
        "there's", "these", "they", "they'd", "they'll", "they're", "they've", "this", "those", "through", "to",
        "too", "under", "until", "up", "very", "was", "wasn't", "we", "we'd", "we'll", "we're", "we've", "were",
        "weren't", "what", "what's", "when", "when's", "where", "where's", "which", "while", "who", "who's",
        "whom", "why", "why's", "with", "won't", "would", "wouldn't", "you", "you'd", "you'll", "you're", "you've",
        "your", "yours", "yourself", "yourselves", "tell", "give", "show", "please", "want", "need", "like"
    };

    public RagService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<List<KnowledgeChunkDto>> RetrieveRelevantChunksAsync(string query, int topK = 3)
    {
        if (string.IsNullOrWhiteSpace(query))
            return new List<KnowledgeChunkDto>();

        // Ensure database has knowledge base seeded
        await SeedDefaultKnowledgeBaseAsync();

        var docs = await _context.KnowledgeDocuments
            .AsNoTracking()
            .Where(d => d.IsActive && !d.IsDeleted)
            .ToListAsync();

        if (docs.Count == 0)
            return new List<KnowledgeChunkDto>();

        // 1. Tokenize query
        var queryTokens = Tokenize(query);
        if (queryTokens.Count == 0)
        {
            // Fallback: return top documents by default
            return docs.Take(topK).Select(d => MapToDto(d, 1.0, new List<string>())).ToList();
        }

        // 2. Score each document using hybrid keyword + category + semantic weight matching
        var scoredDocs = new List<KnowledgeChunkDto>();

        foreach (var doc in docs)
        {
            double score = 0.0;
            var matchedTerms = new List<string>();

            var titleTokens = Tokenize(doc.Title);
            var categoryTokens = Tokenize(doc.Category);
            var keywordTokens = Tokenize(doc.Keywords);
            var contentTokens = Tokenize(doc.Content);

            foreach (var token in queryTokens)
            {
                bool matchedInDoc = false;

                // Match in Title (High relevance weight = 4.0)
                if (titleTokens.Contains(token))
                {
                    score += 4.0;
                    matchedInDoc = true;
                }

                // Match in Keywords (Weight = 3.5)
                if (keywordTokens.Contains(token))
                {
                    score += 3.5;
                    matchedInDoc = true;
                }

                // Match in Category (Weight = 2.5)
                if (categoryTokens.Contains(token))
                {
                    score += 2.5;
                    matchedInDoc = true;
                }

                // Match in Body Content (Weight = 1.0 per occurrence, capped at 3.0)
                int contentMatches = doc.Content.Split(new[] { ' ', '.', ',', '!', '?' }, StringSplitOptions.RemoveEmptyEntries)
                    .Count(w => string.Equals(w, token, StringComparison.OrdinalIgnoreCase));

                if (contentMatches > 0)
                {
                    score += Math.Min(contentMatches * 1.0, 3.0);
                    matchedInDoc = true;
                }

                if (matchedInDoc && !matchedTerms.Contains(token))
                {
                    matchedTerms.Add(token);
                }
            }

            // Bonus score for multiple term coverage
            if (matchedTerms.Count > 1)
            {
                score *= (1.0 + (matchedTerms.Count * 0.25));
            }

            if (score > 0)
            {
                scoredDocs.Add(MapToDto(doc, Math.Round(score, 2), matchedTerms));
            }
        }

        // 3. Return top-K highest scoring chunks
        var results = scoredDocs
            .OrderByDescending(d => d.RelevanceScore)
            .Take(topK)
            .ToList();

        // If no strong match found, return top foundational policies (Eligibility, Repayment, Products)
        if (results.Count == 0)
        {
            results = docs
                .Take(topK)
                .Select(d => MapToDto(d, 0.5, new List<string> { "standard policy" }))
                .ToList();
        }

        return results;
    }

    public string BuildAugmentedSystemPrompt(string userQuery, IEnumerable<dynamic> liveProducts, List<KnowledgeChunkDto> retrievedChunks)
    {
        var productsSummary = string.Join("\n", liveProducts.Select(t =>
            $"• {t.Name}: {t.InterestRate}% annual interest | Limit: PKR {t.MinAmount:N0} to PKR {t.MaxAmount:N0} | Term: {t.MinTermMonths} to {t.MaxTermMonths} months | Guarantor Required: {(t.RequiresGuarantor ? "Yes" : "No")} | {t.Description}"));

        var knowledgeContext = retrievedChunks.Count > 0
            ? string.Join("\n\n", retrievedChunks.Select(c =>
                $"[Source: {c.SourceReference} | Category: {c.Category}]\nDocument: {c.Title}\n{c.Content}"))
            : "No specific bank policy documents matched. Rely on standard corporate banking rules.";

        return $"""
        You are 'LMS Assistant', the professional, friendly, and authoritative AI Banking Copilot for LMS Capital Banking Corp.
        You operate using a Retrieval-Augmented Generation (RAG) architecture with real-time database grounding.

        === RETRIEVED BANK POLICIES & KNOWLEDGE CORPUS ===
        {knowledgeContext}

        === LIVE ACTIVE LOAN PRODUCTS (REAL-TIME DATABASE) ===
        {productsSummary}

        === GUIDELINES FOR ANSWERING ===
        1. Ground your answers strictly in the retrieved bank policies and live product data above. Never invent fees, interest rates, or eligibility rules.
        2. When quoting statutory terms, grace periods, or penalties, cite the relevant policy section (e.g. "Per LMS Legal Facility Terms...").
        3. Explain rules clearly, politely, and transparently to help customers understand and apply for loans.
        4. If estimating monthly installments, use the standard reducing amortization formula: EMI = P * r * (1+r)^n / ((1+r)^n - 1).
        5. Structure responses cleanly using bullet points and bold headers for readability.
        """;
    }

    public async Task<List<KnowledgeChunkDto>> GetAllDocumentsAsync()
    {
        await SeedDefaultKnowledgeBaseAsync();

        var docs = await _context.KnowledgeDocuments
            .AsNoTracking()
            .Where(d => d.IsActive && !d.IsDeleted)
            .OrderBy(d => d.Category)
            .ThenBy(d => d.Title)
            .ToListAsync();

        return docs.Select(d => MapToDto(d, 1.0, new List<string>())).ToList();
    }

    public async Task SeedDefaultKnowledgeBaseAsync()
    {
        if (await _context.KnowledgeDocuments.AnyAsync(d => !d.IsDeleted))
            return;

        var defaultDocs = new List<KnowledgeDocument>
        {
            new()
            {
                Title = "Borrower Eligibility & Credit Standards",
                Category = "Eligibility",
                SourceReference = "LMS Credit & Underwriting Policy v2.4, Section 2.1",
                Keywords = "eligibility, qualify, criteria, age, income, salary, dti, debt to income, credit score, requirements, minimum, employment",
                Content = """
                1. Age Limits: The applicant must be between 21 and 65 years of age at loan maturity.
                2. Minimum Monthly Income:
                   - Salaried Individuals: Minimum net verifiable monthly income of PKR 35,000.
                   - Self-Employed / Business Owners: Minimum verifiable monthly income of PKR 75,000.
                3. Debt-to-Income (DTI) Ratio: Total monthly debt obligations (including the requested loan EMI) must not exceed 45% of verifiable net monthly disposable income.
                4. Employment Stability:
                   - Salaried: Minimum 1 year continuous employment (or 6 months at current employer post-probation).
                   - Business Owners: Minimum 2 years of verifiable continuous business operations.
                5. Credit Bureau Record: Must have a clean credit bureau standing with no active defaults, overdue payments exceeding 60 days, or write-offs within the past 24 months.
                """
            },
            new()
            {
                Title = "Mandatory KYC Documentation Checklist",
                Category = "Documentation",
                SourceReference = "LMS Compliance & KYC Manual, Section 4.2",
                Keywords = "documents, document, cnic, payslip, bank statement, proof, verification, upload, ntn, utility bill, salary slip, papers",
                Content = """
                Applicants must submit clear, readable digital scans of the following mandatory documents:
                1. Identification: Valid Computerized National Identity Card (CNIC / Smart Card) for both applicant and co-applicant/guarantor.
                2. Proof of Income (Salaried):
                   - Last 3 months certified salary slips.
                   - Current employment letter or official salary certificate.
                   - Last 6 months bank account statement stamped by the issuing bank branch.
                3. Proof of Income (Self-Employed / Business):
                   - National Tax Number (NTN) certificate and tax returns for the previous assessment year.
                   - Last 12 months verified commercial bank statements.
                   - Trade license or registration certificate demonstrating business ownership.
                4. Proof of Address: Recent utility bill (electricity, gas, or water) from the last 3 months matching the residential address.
                """
            },
            new()
            {
                Title = "Repayment Schedule, 7-Day Grace Period & Overdue Penalty Clause",
                Category = "Repayment",
                SourceReference = "LMS Legal Facility Agreement, Section 6.3 & Clause 2B",
                Keywords = "repayment, grace period, penalty, surcharge, late fee, due date, installment, overdue, default, 7 days, 2%, schedule, missed payment",
                Content = """
                1. Monthly Due Date: Installments are due on the designated monthly calendar date outlined in the Borrower's Amortization Schedule.
                2. Mandatory Grace Period: Borrowers are granted a statutory grace period of seven (7) calendar days from the installment due date without any late penalty.
                3. Overdue Surcharge Penalty: Any installment remaining unpaid past the 7-day grace period automatically incurs a late surcharge fee of 2.0% per month, calculated on the outstanding installment balance until settled in full.
                4. Default Acceleration & Enforcement: Delinquency exceeding sixty (60) calendar days (two consecutive unpaid installments) constitutes an Event of Default, entitling LMS Capital Banking Corp to accelerate the full outstanding balance and initiate recovery enforcement against the Borrower and Guarantor(s).
                """
            },
            new()
            {
                Title = "Early Loan Prepayment & Foreclosure Guidelines",
                Category = "Repayment",
                SourceReference = "LMS Consumer Lending Regulations, Section 7.1",
                Keywords = "prepayment, early payment, early settlement, foreclose, payoff, advance payment, closing loan early",
                Content = """
                1. Partial Prepayment: Permitted at any time after servicing at least six (6) consecutive monthly installments. Unscheduled payments directly reduce the outstanding principal balance.
                2. Full Early Settlement / Foreclosure:
                   - Personal & Business Loans: A nominal early settlement processing charge of 1.5% applies to the remaining principal balance.
                   - Education Loans: Zero (0%) early repayment penalty; borrowers may pay off educational facilities early at any time without fees.
                3. Foreclosure Certificate: An official No-Objection Certificate (NOC) and Facility Discharge Letter is issued within three (3) working days following final settlement.
                """
            },
            new()
            {
                Title = "Guarantor Eligibility & Joint Legal Liability",
                Category = "Guarantor",
                SourceReference = "LMS Credit Risk & Security Policy, Section 5.1",
                Keywords = "guarantor, guarantee, co-signer, liability, security, co-borrower, obligation, business loan guarantor",
                Content = """
                1. When Required: A verified guarantor is mandatory for all Business Loans exceeding PKR 500,000 and unsecured Personal Loans exceeding PKR 250,000.
                2. Guarantor Qualifications:
                   - Must be an adult citizen of Pakistan aged between 21 and 60 years.
                   - Must possess an independent verifiable monthly income of at least PKR 50,000.
                   - Must have a clean credit history with no historical loan defaults.
                3. Legal Undertaking: The Guarantor signs a legally binding Deed of Guarantee, establishing joint and several liability. In the event of default by the primary borrower, the Guarantor is legally obligated to settle the remaining debt.
                """
            },
            new()
            {
                Title = "Amortization & Monthly Installment (EMI) Mathematical Formula",
                Category = "Calculation",
                SourceReference = "LMS Financial Mathematics Standards (Standard Reducing Amortization)",
                Keywords = "emi, formula, calculate, calculation, installment, monthly payment, interest, math, reducing balance, how emi is calculated",
                Content = """
                LMS uses standard reducing balance monthly amortization:
                1. Monthly Interest Rate (r) = Annual Percentage Rate (APR) / 12 / 100.
                2. Formula: EMI = [P × r × (1 + r)^n] / [(1 + r)^n - 1]
                   - P = Principal Sanctioned Amount (PKR).
                   - r = Monthly Interest Rate.
                   - n = Total Loan Tenure in Months.
                3. Total Payable Obligation = EMI × n.
                4. Total Interest Payable = Total Payable Obligation - Principal Sanctioned Amount.
                Example: For PKR 300,000 at 12.5% for 24 months, estimated EMI is ~PKR 14,192 per month.
                """
            },
            new()
            {
                Title = "Application Processing Workflow & Turnaround Timelines",
                Category = "Workflow",
                SourceReference = "LMS Customer Operations Manual, Section 1.4",
                Keywords = "apply, application, process, timeline, how long, sla, stages, status, disbursement, steps to get loan",
                Content = """
                The LMS loan approval journey follows four transparent stages:
                1. Stage 1 (Application Submission): Borrower registers and fills the online loan application on the portal (takes ~5 minutes).
                2. Stage 2 (Document KYC & Review): Assigned loan officer audits identity, salary slips, and guarantor credentials within 24 business hours.
                3. Stage 3 (Credit Underwriting & Risk Decision): Credit Committee or Senior Underwriter evaluates risk profile, DTI, and credit bureau data to sanction the facility.
                4. Stage 4 (Legal Execution & Disbursement): Borrower inspects the digital Loan Sanction Letter. Upon execution, funds are directly disbursed via bank transfer into the borrower's account within 2-3 business days.
                """
            }
        };

        await _context.KnowledgeDocuments.AddRangeAsync(defaultDocs);
        await _context.SaveChangesAsync();
    }

    private static HashSet<string> Tokenize(string text)
    {
        if (string.IsNullOrWhiteSpace(text))
            return new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        var words = text
            .ToLowerInvariant()
            .Split(new[] { ' ', '\t', '\r', '\n', '.', ',', ';', ':', '!', '?', '-', '_', '(', ')', '[', ']', '/', '\\', '"', '\'', '•', '*' },
                StringSplitOptions.RemoveEmptyEntries);

        var tokens = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var word in words)
        {
            var cleaned = word.Trim();
            if (cleaned.Length > 1 && !StopWords.Contains(cleaned))
            {
                tokens.Add(cleaned);
            }
        }

        return tokens;
    }

    private static KnowledgeChunkDto MapToDto(KnowledgeDocument doc, double score, List<string> matchedTerms)
    {
        return new KnowledgeChunkDto
        {
            Id = doc.Id,
            Title = doc.Title,
            Category = doc.Category,
            Content = doc.Content,
            Keywords = doc.Keywords,
            SourceReference = doc.SourceReference,
            RelevanceScore = score,
            MatchedTerms = matchedTerms
        };
    }
}
