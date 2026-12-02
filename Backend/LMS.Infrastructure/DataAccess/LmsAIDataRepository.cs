using LMS.Application.DTO.AI;
using LMS.Application.Repositories.Interfaces;
using LMS.Domain.Entities;
using LMS.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace LMS.Infrastructure.DataAccess;

/// <summary>
/// Provides strictly role-filtered SQL Server queries for all three internal AI features.
/// Roles:
/// - ADMIN (Role ID 1): Full authorized organization-wide data
/// - MANAGER (Role ID 2): Existing manager scope (operational data; no Branches table in current schema)
/// - OFFICER (Role ID 3): Assigned applications and loans only (AssignedToUserId == userId)
/// - CUSTOMER (Role ID 4): Blocked from all internal AI features
/// </summary>
public class LmsAIDataRepository : ILmsAIDataRepository
{
    private readonly ApplicationDbContext _context;

    private static readonly HashSet<string> StopWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "what", "which", "where", "when", "who", "whom", "whose", "why", "how", "are", "is", "was", "were",
        "the", "and", "for", "with", "about", "from", "into", "show", "tell", "give", "list", "find",
        "many", "much", "all", "any", "has", "have", "had", "does", "did", "can", "could", "would", "should",
        "please", "me", "my", "our", "in", "on", "at", "to", "of", "by", "loan", "loans", "lms", "data"
    };

    public LmsAIDataRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    private async Task<(User User, string RoleKey, bool IsOfficerRestricted)> ValidateInternalUserAsync(int requestingUserId)
    {
        var user = await _context.Users
            .AsNoTracking()
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u =>
                u.Id == requestingUserId &&
                u.IsActive &&
                !u.IsDeleted &&
                u.Role != null &&
                u.Role.IsActive &&
                !u.Role.IsDeleted);

        if (user == null)
            throw new UnauthorizedAccessException("Authenticated user not found or inactive.");

        var roleKey = user.Role.Key.Trim().ToUpperInvariant();
        if (roleKey == "CUSTOMER")
            throw new UnauthorizedAccessException("Customers are not authorized to access internal AI features.");

        bool isOfficerRestricted = roleKey == "OFFICER" || roleKey == "LOAN_OFFICER";
        return (user, roleKey, isOfficerRestricted);
    }

    public async Task<LoanApplicationAIContextDto> GetLoanApplicationContextForAnalysisAsync(
        int requestingUserId,
        int loanApplicationId)
    {
        var (_, _, isOfficerRestricted) = await ValidateInternalUserAsync(requestingUserId);

        var app = await _context.LoanApplications
            .AsNoTracking()
            .Include(a => a.ApplicantUser)
            .Include(a => a.LoanType)
            .Include(a => a.Status)
            .Include(a => a.AssignedToUser)
            .Include(a => a.Documents.Where(d => !d.IsDeleted))
                .ThenInclude(d => d.Status)
            .Include(a => a.Guarantors.Where(g => !g.IsDeleted))
                .ThenInclude(g => g.Status)
            .FirstOrDefaultAsync(a => a.Id == loanApplicationId && !a.IsDeleted);

        if (app == null)
            throw new KeyNotFoundException("Loan application not found.");

        if (isOfficerRestricted && app.AssignedToUserId != requestingUserId)
            throw new UnauthorizedAccessException("Loan Officers can only analyze loan applications assigned to them.");

        var applicantLoans = await _context.Loans
            .AsNoTracking()
            .Where(l => l.BorrowerUserId == app.ApplicantUserId && !l.IsDeleted)
            .Select(l => new { l.OutstandingBalance })
            .ToListAsync();

        decimal estimatedEmi = 0;
        if (app.RequestedAmount > 0 && app.RequestedTermMonths > 0)
        {
            double p = (double)app.RequestedAmount;
            double r = (double)app.LoanType.InterestRate / 12.0 / 100.0;
            int n = app.RequestedTermMonths;
            if (r > 0)
            {
                double factor = Math.Pow(1 + r, n);
                estimatedEmi = (decimal)Math.Round(p * r * factor / (factor - 1), 2);
            }
            else
            {
                estimatedEmi = Math.Round(app.RequestedAmount / app.RequestedTermMonths, 2);
            }
        }

        return new LoanApplicationAIContextDto
        {
            LoanApplicationId = app.Id,
            ApplicationNumber = app.ApplicationNumber,
            ApplicantName = app.ApplicantUser.FullName,
            ApplicantEmail = app.ApplicantUser.Email,
            ApplicantPhone = app.ApplicantUser.PhoneNumber,
            LoanTypeName = app.LoanType.Name,
            InterestRate = app.LoanType.InterestRate,
            ProductMinAmount = app.LoanType.MinAmount,
            ProductMaxAmount = app.LoanType.MaxAmount,
            ProductMinTermMonths = app.LoanType.MinTermMonths,
            ProductMaxTermMonths = app.LoanType.MaxTermMonths,
            RequiresGuarantor = app.LoanType.RequiresGuarantor,
            RequestedAmount = app.RequestedAmount,
            RequestedTermMonths = app.RequestedTermMonths,
            EstimatedMonthlyEmi = estimatedEmi,
            Purpose = app.Purpose,
            StatusName = app.Status.Name,
            SubmittedAt = app.SubmittedAt,
            AssignedOfficerName = app.AssignedToUser?.FullName,
            ApplicantExistingLoansCount = applicantLoans.Count,
            ApplicantExistingOutstandingBalance = applicantLoans.Sum(l => l.OutstandingBalance),
            DocumentsCount = app.Documents.Count,
            Documents = app.Documents.Select(d => (object)new
            {
                d.DocumentType,
                d.FileName,
                Status = d.Status?.Name ?? "Unknown",
                d.IsVerified,
                d.VerificationRemarks,
                d.RejectionRemarks
            }).ToList(),
            GuarantorsCount = app.Guarantors.Count,
            Guarantors = app.Guarantors.Select(g => (object)new
            {
                g.FullName,
                g.RelationshipToApplicant,
                Status = g.Status?.Name ?? "Unknown",
                HasNationalId = !string.IsNullOrWhiteSpace(g.NationalIdNumber),
                g.VerificationRemarks,
                g.RejectionRemarks
            }).ToList()
        };
    }

    public async Task<ReportDataSnapshotDto> GetRoleScopedReportDataAsync(
        int requestingUserId,
        string reportType,
        DateTime? fromDate = null,
        DateTime? toDate = null,
        string? statusKey = null,
        string? search = null)
    {
        var (_, _, isOfficerRestricted) = await ValidateInternalUserAsync(requestingUserId);

        var normalizedType = (reportType ?? "loans").Trim().ToLowerInvariant();
        var scopeLabel = isOfficerRestricted
            ? "Assigned Officer Portfolio Scope"
            : "Organization-Wide Portfolio Scope";

        var snapshot = new ReportDataSnapshotDto
        {
            ReportType = normalizedType,
            DataScope = scopeLabel
        };

        var toDateEnd = toDate.HasValue ? toDate.Value.Date.AddDays(1) : (DateTime?)null;

        switch (normalizedType)
        {
            case "repayments":
            {
                snapshot.ReportCategoryTitle = "Repayment Collection Summary";
                var query = _context.Repayments
                    .AsNoTracking()
                    .Include(r => r.Status)
                    .Include(r => r.Loan)
                        .ThenInclude(l => l.BorrowerUser)
                    .Include(r => r.Loan)
                        .ThenInclude(l => l.LoanApplication)
                    .Where(r => !r.IsDeleted);

                if (isOfficerRestricted)
                    query = query.Where(r => r.Loan.LoanApplication.AssignedToUserId == requestingUserId);
                if (!string.IsNullOrWhiteSpace(statusKey))
                    query = query.Where(r => r.Status.Key == statusKey.Trim());
                if (fromDate.HasValue)
                    query = query.Where(r => r.PaidAt >= fromDate.Value.Date);
                if (toDateEnd.HasValue)
                    query = query.Where(r => r.PaidAt < toDateEnd.Value);
                if (!string.IsNullOrWhiteSpace(search))
                {
                    var s = search.Trim();
                    query = query.Where(r =>
                        r.PaymentReference.Contains(s) ||
                        r.Loan.LoanNumber.Contains(s) ||
                        r.Loan.BorrowerUser.FullName.Contains(s));
                }

                var items = await query.OrderByDescending(r => r.PaidAt).ToListAsync();
                snapshot.TotalRecords = items.Count;
                snapshot.PrimaryMetricLabel = "Total Repayments Amount";
                snapshot.TotalPrimaryAmount = items.Sum(r => r.Amount);
                snapshot.SecondaryMetricLabel = "Interest Paid";
                snapshot.TotalSecondaryAmount = items.Sum(r => r.InterestPaid);
                snapshot.StatusBreakdown = items.GroupBy(r => r.Status?.Name ?? "Unknown").ToDictionary(g => g.Key, g => g.Count());
                snapshot.SampleRecords = items.Take(40).Select(r => new ReportRecordSummaryRowDto
                {
                    ReferenceNumber = r.PaymentReference,
                    PartyName = r.Loan?.BorrowerUser?.FullName ?? "Unknown",
                    Amount = r.Amount,
                    SecondaryAmount = r.PrincipalPaid,
                    SecondaryAmountMeaning = "Principal Paid",
                    Status = r.Status?.Name ?? "Unknown",
                    Date = r.PaidAt.ToString("yyyy-MM-dd")
                }).ToList();
                break;
            }

            case "overdue":
            {
                snapshot.ReportCategoryTitle = "Overdue Installments Summary";
                var today = DateTime.UtcNow.Date;
                var query = _context.RepaymentSchedules
                    .AsNoTracking()
                    .Include(s => s.Status)
                    .Include(s => s.Loan)
                        .ThenInclude(l => l.BorrowerUser)
                    .Include(s => s.Loan)
                        .ThenInclude(l => l.LoanApplication)
                    .Where(s => !s.IsDeleted && s.Status.Key == "REPAYMENT_PENDING" && s.DueDate < today);

                if (isOfficerRestricted)
                    query = query.Where(s => s.Loan.LoanApplication.AssignedToUserId == requestingUserId);
                if (fromDate.HasValue)
                    query = query.Where(s => s.DueDate >= fromDate.Value.Date);
                if (toDateEnd.HasValue)
                    query = query.Where(s => s.DueDate < toDateEnd.Value);
                if (!string.IsNullOrWhiteSpace(search))
                {
                    var term = search.Trim();
                    query = query.Where(s => s.Loan.LoanNumber.Contains(term) || s.Loan.BorrowerUser.FullName.Contains(term));
                }

                var items = await query.OrderBy(s => s.DueDate).ToListAsync();
                snapshot.TotalRecords = items.Count;
                snapshot.PrimaryMetricLabel = "Total Overdue Installments Due";
                snapshot.TotalPrimaryAmount = items.Sum(s => s.TotalDue);
                snapshot.SecondaryMetricLabel = "Remaining Unpaid Overdue Balance";
                snapshot.TotalSecondaryAmount = items.Sum(s => Math.Max(0, s.TotalDue - s.PaidAmount));
                snapshot.StatusBreakdown = items.GroupBy(s => s.Status?.Name ?? "Overdue").ToDictionary(g => g.Key, g => g.Count());
                snapshot.SampleRecords = items.Take(40).Select(s => new ReportRecordSummaryRowDto
                {
                    ReferenceNumber = $"{s.Loan?.LoanNumber ?? "N/A"} (Inst #{s.InstallmentNumber})",
                    PartyName = s.Loan?.BorrowerUser?.FullName ?? "Unknown",
                    Amount = s.TotalDue,
                    SecondaryAmount = Math.Max(0, s.TotalDue - s.PaidAmount),
                    SecondaryAmountMeaning = "Remaining Unpaid Overdue Balance",
                    Status = "Overdue",
                    Date = s.DueDate.ToString("yyyy-MM-dd"),
                    DaysOverdue = (today - s.DueDate.Date).Days
                }).ToList();
                break;
            }

            case "disbursements":
            {
                snapshot.ReportCategoryTitle = "Loan Disbursement Summary";
                var query = _context.Loans
                    .AsNoTracking()
                    .Include(l => l.BorrowerUser)
                    .Include(l => l.DisbursedByUser)
                    .Include(l => l.LoanApplication).ThenInclude(a => a.LoanType)
                    .Where(l => !l.IsDeleted && l.DisbursedAt != null);

                if (isOfficerRestricted)
                    query = query.Where(l => l.LoanApplication.AssignedToUserId == requestingUserId);
                if (fromDate.HasValue)
                    query = query.Where(l => l.DisbursedAt >= fromDate.Value.Date);
                if (toDateEnd.HasValue)
                    query = query.Where(l => l.DisbursedAt < toDateEnd.Value);
                if (!string.IsNullOrWhiteSpace(search))
                {
                    var s = search.Trim();
                    query = query.Where(l => l.LoanNumber.Contains(s) || l.BorrowerUser.FullName.Contains(s));
                }

                var items = await query.OrderByDescending(l => l.DisbursedAt).ToListAsync();
                snapshot.TotalRecords = items.Count;
                snapshot.PrimaryMetricLabel = "Total Principal Disbursed";
                snapshot.TotalPrimaryAmount = items.Sum(l => l.PrincipalAmount);
                snapshot.SecondaryMetricLabel = "Total Payable Obligation";
                snapshot.TotalSecondaryAmount = items.Sum(l => l.TotalPayableAmount);
                snapshot.AverageInterestRate = items.Count > 0 ? Math.Round(items.Average(l => l.InterestRate), 2) : 0;
                snapshot.LoanTypeBreakdown = items.GroupBy(l => l.LoanApplication?.LoanType?.Name ?? "Standard").ToDictionary(g => g.Key, g => g.Count());
                snapshot.SampleRecords = items.Take(40).Select(l => new ReportRecordSummaryRowDto
                {
                    ReferenceNumber = l.LoanNumber,
                    PartyName = l.BorrowerUser?.FullName ?? "Unknown",
                    LoanTypeName = l.LoanApplication?.LoanType?.Name,
                    Amount = l.PrincipalAmount,
                    SecondaryAmount = l.TotalPayableAmount,
                    SecondaryAmountMeaning = "Total Payable Obligation",
                    InterestRate = l.InterestRate,
                    Status = $"Disbursed by {l.DisbursedByUser?.FullName ?? "System"}",
                    Date = l.DisbursedAt?.ToString("yyyy-MM-dd") ?? "N/A"
                }).ToList();
                break;
            }

            case "outstanding":
            default:
            {
                bool isOutstanding = normalizedType == "outstanding";
                snapshot.ReportCategoryTitle = isOutstanding ? "Outstanding Loan Summary" : "Loan Portfolio Summary";

                var query = _context.Loans
                    .AsNoTracking()
                    .Include(l => l.Status)
                    .Include(l => l.BorrowerUser)
                    .Include(l => l.LoanApplication).ThenInclude(a => a.LoanType)
                    .Where(l => !l.IsDeleted);

                if (isOfficerRestricted)
                    query = query.Where(l => l.LoanApplication.AssignedToUserId == requestingUserId);
                if (isOutstanding)
                    query = query.Where(l => l.Status.Key == "LOAN_ACTIVE");
                else if (!string.IsNullOrWhiteSpace(statusKey))
                    query = query.Where(l => l.Status.Key == statusKey.Trim());
                if (fromDate.HasValue)
                    query = query.Where(l => l.CreatedAt >= fromDate.Value.Date);
                if (toDateEnd.HasValue)
                    query = query.Where(l => l.CreatedAt < toDateEnd.Value);
                if (!string.IsNullOrWhiteSpace(search))
                {
                    var s = search.Trim();
                    query = query.Where(l =>
                        l.LoanNumber.Contains(s) ||
                        l.BorrowerUser.FullName.Contains(s) ||
                        l.BorrowerUser.Email.Contains(s));
                }

                var items = await query.OrderByDescending(l => l.CreatedAt).ToListAsync();
                snapshot.TotalRecords = items.Count;
                snapshot.PrimaryMetricLabel = "Total Principal Disbursed";
                snapshot.TotalPrimaryAmount = items.Sum(l => l.PrincipalAmount);
                snapshot.SecondaryMetricLabel = "Total Unpaid Outstanding Balance";
                snapshot.TotalSecondaryAmount = items.Sum(l => l.OutstandingBalance);
                snapshot.AverageInterestRate = items.Count > 0 ? Math.Round(items.Average(l => l.InterestRate), 2) : 0;
                snapshot.StatusBreakdown = items.GroupBy(l => l.Status?.Name ?? "Unknown").ToDictionary(g => g.Key, g => g.Count());
                snapshot.LoanTypeBreakdown = items.GroupBy(l => l.LoanApplication?.LoanType?.Name ?? "Standard").ToDictionary(g => g.Key, g => g.Count());
                snapshot.SampleRecords = items.Take(40).Select(l => new ReportRecordSummaryRowDto
                {
                    ReferenceNumber = l.LoanNumber,
                    PartyName = l.BorrowerUser?.FullName ?? "Unknown",
                    LoanTypeName = l.LoanApplication?.LoanType?.Name,
                    Amount = l.PrincipalAmount,
                    SecondaryAmount = l.OutstandingBalance,
                    SecondaryAmountMeaning = "Unpaid Outstanding Balance",
                    InterestRate = l.InterestRate,
                    Status = l.Status?.Name ?? "Unknown",
                    Date = (l.DisbursedAt ?? l.CreatedAt).ToString("yyyy-MM-dd")
                }).ToList();
                break;
            }
        }

        return snapshot;
    }

    public async Task<LmsAssistantDatabaseContextDto> QueryRoleScopedLmsDataForAssistantAsync(
        int requestingUserId,
        string question)
    {
        var (user, _, isOfficerRestricted) = await ValidateInternalUserAsync(requestingUserId);
        var today = DateTime.UtcNow.Date;
        var monthStart = new DateTime(today.Year, today.Month, 1);

        var ctx = new LmsAssistantDatabaseContextDto
        {
            EmployeeName = user.FullName,
            EmployeeRole = user.Role.Name,
            DataScope = isOfficerRestricted
                ? $"Loan Officer Scope (Assigned to {user.FullName} only)"
                : "Organization-Wide LMS Database Scope",
            QueriedAtUtc = DateTime.UtcNow
        };

        var appsQuery = _context.LoanApplications
            .AsNoTracking()
            .Include(a => a.Status)
            .Include(a => a.ApplicantUser)
            .Include(a => a.LoanType)
            .Include(a => a.AssignedToUser)
            .Where(a => !a.IsDeleted);

        var loansQuery = _context.Loans
            .AsNoTracking()
            .Include(l => l.Status)
            .Include(l => l.BorrowerUser)
            .Include(l => l.DisbursedByUser)
            .Include(l => l.LoanApplication).ThenInclude(a => a.LoanType)
            .Include(l => l.LoanApplication).ThenInclude(a => a.AssignedToUser)
            .Where(l => !l.IsDeleted);

        var repaymentsQuery = _context.Repayments
            .AsNoTracking()
            .Include(r => r.Status)
            .Include(r => r.Loan).ThenInclude(l => l.BorrowerUser)
            .Where(r => !r.IsDeleted);

        var schedulesQuery = _context.RepaymentSchedules
            .AsNoTracking()
            .Include(s => s.Status)
            .Include(s => s.Loan).ThenInclude(l => l.BorrowerUser)
            .Where(s => !s.IsDeleted);

        var docsQuery = _context.LoanDocuments.AsNoTracking().Where(d => !d.IsDeleted && d.Status.Key == "DOCUMENT_PENDING");
        var guarQuery = _context.LoanGuarantors.AsNoTracking().Where(g => !g.IsDeleted && g.Status.Key == "GUARANTOR_PENDING");

        if (isOfficerRestricted)
        {
            appsQuery = appsQuery.Where(a => a.AssignedToUserId == requestingUserId);
            loansQuery = loansQuery.Where(l => l.LoanApplication.AssignedToUserId == requestingUserId);
            repaymentsQuery = repaymentsQuery.Where(r => r.Loan.LoanApplication.AssignedToUserId == requestingUserId);
            schedulesQuery = schedulesQuery.Where(s => s.Loan.LoanApplication.AssignedToUserId == requestingUserId);
            docsQuery = docsQuery.Where(d => d.LoanApplication.AssignedToUserId == requestingUserId);
            guarQuery = guarQuery.Where(g => g.LoanApplication.AssignedToUserId == requestingUserId);
        }

        var appsList = await appsQuery.OrderByDescending(a => a.CreatedAt).ToListAsync();
        var loansList = await loansQuery.OrderByDescending(l => l.CreatedAt).ToListAsync();
        var repaymentsList = await repaymentsQuery.OrderByDescending(r => r.PaidAt).ToListAsync();
        var overdueList = await schedulesQuery
            .Where(s =>
                s.Status.Key != "REPAYMENT_COMPLETED" &&
                s.Status.Key != "SCHEDULE_PAID" &&
                (s.DueDate < today || s.Status.Key == "SCHEDULE_OVERDUE"))
            .OrderBy(s => s.DueDate)
            .ToListAsync();

        ctx.TotalApplications = appsList.Count;
        ctx.UnassignedApplications = isOfficerRestricted ? 0 : appsList.Count(a => a.AssignedToUserId == null);
        ctx.ApplicationsByStatus = appsList
            .GroupBy(a => a.Status?.Name ?? "Unknown")
            .ToDictionary(g => g.Key, g => g.Count());

        ctx.TotalLoans = loansList.Count;
        ctx.ActiveLoansCount = loansList.Count(l => l.Status?.Key == "LOAN_ACTIVE");
        ctx.ClosedLoansCount = loansList.Count(l => l.Status?.Key == "LOAN_CLOSED");
        ctx.TotalPrincipalDisbursed = loansList.Sum(l => l.PrincipalAmount);
        ctx.TotalPayableAmount = loansList.Sum(l => l.TotalPayableAmount);
        ctx.TotalOutstandingBalance = loansList.Sum(l => l.OutstandingBalance);

        var disbursedThisMonth = loansList.Where(l => l.DisbursedAt.HasValue && l.DisbursedAt.Value >= monthStart).ToList();
        ctx.LoansDisbursedThisMonthCount = disbursedThisMonth.Count;
        ctx.LoansDisbursedThisMonthAmount = disbursedThisMonth.Sum(l => l.PrincipalAmount);

        ctx.TotalRepaymentsCount = repaymentsList.Count;
        ctx.TotalCollectedAmount = repaymentsList
            .Where(r => r.Status?.Key == "REPAYMENT_COMPLETED")
            .Sum(r => r.Amount);
        ctx.RepaymentsCollectedThisMonthAmount = repaymentsList
            .Where(r => r.Status?.Key == "REPAYMENT_COMPLETED" && r.PaidAt >= monthStart)
            .Sum(r => r.Amount);

        var pendingRepaymentsList = repaymentsList
            .Where(r => r.Status?.Key == "REPAYMENT_PENDING")
            .ToList();
        ctx.PendingVerificationRepaymentsCount = pendingRepaymentsList.Count;
        ctx.PendingVerificationRepaymentsAmount = pendingRepaymentsList.Sum(r => r.Amount);

        ctx.OverdueInstallmentsCount = overdueList.Count;
        ctx.OverdueInstallmentsAmount = overdueList.Sum(s => Math.Max(0, s.TotalDue - s.PaidAmount));
        ctx.PendingDocumentsCount = await docsQuery.CountAsync();
        ctx.PendingGuarantorsCount = await guarQuery.CountAsync();

        var penaltiesQuery = _context.LoanPenaltyTransactions
            .AsNoTracking()
            .Include(p => p.Loan)
                .ThenInclude(l => l.BorrowerUser)
            .Include(p => p.Loan)
                .ThenInclude(l => l.LoanApplication)
            .Include(p => p.RepaymentSchedule)
            .Where(p => !p.IsDeleted && !p.Loan.IsDeleted);

        if (isOfficerRestricted)
        {
            penaltiesQuery = penaltiesQuery.Where(p => p.Loan.LoanApplication.AssignedToUserId == requestingUserId);
        }

        var penaltiesList = await penaltiesQuery
            .OrderByDescending(p => p.AppliedDate)
            .ToListAsync();

        ctx.TotalPenaltiesGeneratedAmount = penaltiesList.Where(p => !p.IsWaived).Sum(p => p.PenaltyAmount);
        ctx.TotalOutstandingPenaltiesAmount = penaltiesList
            .Where(p => !p.IsPaid && !p.IsWaived)
            .Sum(p => Math.Max(0, p.PenaltyAmount - p.PaidAmount));

        ctx.LatePaymentPolicies = await _context.LatePaymentPolicies
            .AsNoTracking()
            .Where(p => !p.IsDeleted && p.IsActive)
            .OrderByDescending(p => p.EffectiveFrom)
            .Select(p => (object)new
            {
                p.PolicyName,
                p.GracePeriodDays,
                p.InitialPenaltyPercentage,
                p.MonthlyPenaltyPercentage,
                p.InitialPenaltyFrequency,
                p.MonthlyPenaltyFrequency,
                p.IsCompounding,
                EffectiveFrom = p.EffectiveFrom.ToString("yyyy-MM-dd"),
                EffectiveTo = p.EffectiveTo.HasValue ? p.EffectiveTo.Value.ToString("yyyy-MM-dd") : "Open"
            })
            .ToListAsync();

        ctx.RecentPenaltyTransactions = penaltiesList.Take(20).Select(p => (object)new
        {
            LoanNumber = p.Loan?.LoanNumber ?? "N/A",
            BorrowerName = p.Loan?.BorrowerUser?.FullName ?? "Unknown",
            InstallmentNumber = p.RepaymentSchedule?.InstallmentNumber ?? 0,
            p.PenaltyType,
            p.PenaltyRate,
            p.CalculationBaseAmount,
            p.PenaltyAmount,
            p.PaidAmount,
            p.BillingPeriod,
            AppliedDate = p.AppliedDate.ToString("yyyy-MM-dd"),
            p.IsPaid,
            p.IsWaived
        }).ToList();

        ctx.LoanProducts = await _context.LoanTypes
            .AsNoTracking()
            .Where(t => !t.IsDeleted)
            .Select(t => (object)new
            {
                t.Name,
                t.Code,
                t.InterestRate,
                t.MinAmount,
                t.MaxAmount,
                t.MinTermMonths,
                t.MaxTermMonths,
                t.RequiresGuarantor,
                t.IsActive
            })
            .ToListAsync();

        if (!isOfficerRestricted)
        {
            ctx.OfficerWorkloads = await _context.Users
                .AsNoTracking()
                .Where(u => u.IsActive && !u.IsDeleted && (u.Role.Key == "OFFICER" || u.Role.Key == "LOAN_OFFICER"))
                .Select(u => (object)new
                {
                    OfficerId = u.Id,
                    OfficerName = u.FullName,
                    AssignedApplications = _context.LoanApplications.Count(a => !a.IsDeleted && a.AssignedToUserId == u.Id),
                    ApprovedApplications = _context.LoanApplications.Count(a => !a.IsDeleted && a.AssignedToUserId == u.Id && a.Status.Key == "APPLICATION_APPROVED"),
                    UnderReviewApplications = _context.LoanApplications.Count(a => !a.IsDeleted && a.AssignedToUserId == u.Id && a.Status.Key == "APPLICATION_UNDER_REVIEW")
                })
                .ToListAsync();
        }

        var tokens = ExtractSearchTokens(question);

        var matchedApps = tokens.Count > 0
            ? appsList.Where(a => tokens.Any(tok =>
                a.ApplicationNumber.Contains(tok, StringComparison.OrdinalIgnoreCase) ||
                (a.ApplicantUser?.FullName?.Contains(tok, StringComparison.OrdinalIgnoreCase) ?? false) ||
                (a.LoanType?.Name?.Contains(tok, StringComparison.OrdinalIgnoreCase) ?? false) ||
                (a.Status?.Name?.Contains(tok, StringComparison.OrdinalIgnoreCase) ?? false) ||
                (a.AssignedToUser?.FullName?.Contains(tok, StringComparison.OrdinalIgnoreCase) ?? false)))
                .Take(20)
                .ToList()
            : appsList.Take(15).ToList();

        ctx.MatchedApplications = matchedApps.Select(a => (object)new
        {
            a.Id,
            a.ApplicationNumber,
            ApplicantName = a.ApplicantUser?.FullName ?? "Unknown",
            LoanType = a.LoanType?.Name ?? "N/A",
            a.RequestedAmount,
            a.RequestedTermMonths,
            Status = a.Status?.Name ?? "Unknown",
            AssignedOfficer = a.AssignedToUser?.FullName ?? "Unassigned",
            SubmittedDate = (a.SubmittedAt ?? a.CreatedAt).ToString("yyyy-MM-dd")
        }).ToList();

        var matchedLoans = tokens.Count > 0
            ? loansList.Where(l => tokens.Any(tok =>
                l.LoanNumber.Contains(tok, StringComparison.OrdinalIgnoreCase) ||
                (l.BorrowerUser?.FullName?.Contains(tok, StringComparison.OrdinalIgnoreCase) ?? false) ||
                (l.LoanApplication?.LoanType?.Name?.Contains(tok, StringComparison.OrdinalIgnoreCase) ?? false) ||
                (l.Status?.Name?.Contains(tok, StringComparison.OrdinalIgnoreCase) ?? false) ||
                (l.LoanApplication?.AssignedToUser?.FullName?.Contains(tok, StringComparison.OrdinalIgnoreCase) ?? false)))
                .Take(20)
                .ToList()
            : loansList.Take(15).ToList();

        ctx.MatchedLoans = matchedLoans.Select(l => (object)new
        {
            l.Id,
            l.LoanNumber,
            BorrowerName = l.BorrowerUser?.FullName ?? "Unknown",
            LoanType = l.LoanApplication?.LoanType?.Name ?? "N/A",
            l.PrincipalAmount,
            l.InterestRate,
            l.TermMonths,
            l.TotalPayableAmount,
            l.OutstandingBalance,
            Status = l.Status?.Name ?? "Unknown",
            AssignedOfficer = l.LoanApplication?.AssignedToUser?.FullName ?? "Unassigned",
            DisbursedBy = l.DisbursedByUser?.FullName,
            DisbursedAt = l.DisbursedAt?.ToString("yyyy-MM-dd")
        }).ToList();

        ctx.OverdueInstallments = overdueList.Take(20).Select(s => (object)new
        {
            LoanNumber = s.Loan?.LoanNumber ?? "N/A",
            BorrowerName = s.Loan?.BorrowerUser?.FullName ?? "Unknown",
            s.InstallmentNumber,
            DueDate = s.DueDate.ToString("yyyy-MM-dd"),
            DaysOverdue = (today - s.DueDate.Date).Days,
            RemainingDue = Math.Max(0, s.TotalDue - s.PaidAmount)
        }).ToList();

        ctx.PendingRepayments = pendingRepaymentsList.Take(20).Select(r => (object)new
        {
            r.PaymentReference,
            LoanNumber = r.Loan?.LoanNumber ?? "N/A",
            BorrowerName = r.Loan?.BorrowerUser?.FullName ?? "Unknown",
            r.Amount,
            r.PaymentMethod,
            PaidAt = r.PaidAt.ToString("yyyy-MM-dd")
        }).ToList();

        return ctx;
    }

    private static List<string> ExtractSearchTokens(string question)
    {
        if (string.IsNullOrWhiteSpace(question))
            return new List<string>();

        return question
            .Split(new[] { ' ', ',', '.', '?', '!', ':', ';', '"', '\'', '(', ')' }, StringSplitOptions.RemoveEmptyEntries)
            .Select(w => w.Trim())
            .Where(w => w.Length > 2 && !StopWords.Contains(w))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
    }
}
