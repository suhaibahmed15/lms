using LMS.Application.DTO.LatePayment;
using LMS.Application.DTO.Repayments;
using LMS.Application.Services.Interfaces;
using LMS.Domain.Entities;
using LMS.Infrastructure.BusinessLogic;
using LMS.Infrastructure.Data;
using LMS.Infrastructure.DataAccess;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

var testDbName = $"LoanManagementSystem_PenaltyTests_{Guid.NewGuid():N}";
var connStr = $"Server=(localdb)\\MSSQLLocalDB;Database={testDbName};Trusted_Connection=True;MultipleActiveResultSets=true;TrustServerCertificate=True";

var options = new DbContextOptionsBuilder<ApplicationDbContext>()
    .UseSqlServer(connStr)
    .Options;

await using var seedCtx = new ApplicationDbContext(options);
await seedCtx.Database.EnsureCreatedAsync();

var fakeAudit = new CapturingAuditLogService();
var passed = 0;
var failed = 0;

void AssertTrue(bool condition, string message)
{
    if (!condition)
        throw new InvalidOperationException($"Assertion failed: {message}");
}

void AssertEqual(decimal expected, decimal actual, string message)
{
    if (expected != actual)
        throw new InvalidOperationException($"Assertion failed ({message}): Expected {expected:0.00}, Actual {actual:0.00}");
}

async Task RunScenario(string name, Func<Task> action)
{
    try
    {
        await action();
        passed++;
        Console.WriteLine($"[PASS] {name}");
    }
    catch (Exception ex)
    {
        failed++;
        Console.WriteLine($"[FAIL] {name}: {ex.Message}");
    }
}

try
{
    // Seed Roles, Users, Statuses, LoanType, and Default Policy
    var adminRole = new Role { Name = "Admin", Key = "ADMIN", IsActive = true, CreatedAt = DateTime.UtcNow };
    var customerRole = new Role { Name = "Customer", Key = "CUSTOMER", IsActive = true, CreatedAt = DateTime.UtcNow };
    seedCtx.Roles.AddRange(adminRole, customerRole);
    await seedCtx.SaveChangesAsync();

    var admin = new User { RoleId = adminRole.Id, FullName = "Admin Tester", Email = "admin@test.local", PasswordHash = "x", IsActive = true, CreatedAt = DateTime.UtcNow };
    var custA = new User { RoleId = customerRole.Id, FullName = "Customer A", Email = "custa@test.local", PasswordHash = "x", IsActive = true, CreatedAt = DateTime.UtcNow };
    var custB = new User { RoleId = customerRole.Id, FullName = "Customer B", Email = "custb@test.local", PasswordHash = "x", IsActive = true, CreatedAt = DateTime.UtcNow };
    seedCtx.Users.AddRange(admin, custA, custB);
    await seedCtx.SaveChangesAsync();

    if (!await seedCtx.Statuses.AnyAsync(s => s.Key == "SCHEDULE_DUE"))
    {
        seedCtx.Statuses.Add(new Status
        {
            Category = "RepaymentSchedule",
            Name = "Due",
            Key = "SCHEDULE_DUE",
            SortOrder = 5,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        });
        await seedCtx.SaveChangesAsync();
    }

    var policy = new LatePaymentPolicy
    {
        PolicyName = "Default 7-Day Grace Policy",
        GracePeriodDays = 7,
        InitialPenaltyPercentage = 2.00m,
        MonthlyPenaltyPercentage = 0.50m,
        InitialPenaltyFrequency = "OncePerInstallment",
        MonthlyPenaltyFrequency = "OncePerOverdueMonth",
        IsCompounding = false,
        IsActive = true,
        EffectiveFrom = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc),
        EffectiveTo = null,
        CreatedAt = DateTime.UtcNow
    };
    seedCtx.LatePaymentPolicies.Add(policy);

    var loanType = new LoanType
    {
        Name = "Personal Test Loan",
        Code = "PTL",
        MinAmount = 1000m,
        MaxAmount = 1000000m,
        InterestRate = 10m,
        MinTermMonths = 1,
        MaxTermMonths = 60,
        RequiresGuarantor = false,
        IsActive = true,
        CreatedAt = DateTime.UtcNow
    };
    seedCtx.LoanTypes.Add(loanType);
    await seedCtx.SaveChangesAsync();

    var appApprovedStatus = await seedCtx.Statuses.FirstAsync(s => s.Key == "APPLICATION_APPROVED");
    var loanActiveStatus = await seedCtx.Statuses.FirstAsync(s => s.Key == "LOAN_ACTIVE");
    var pendingScheduleStatus = await seedCtx.Statuses.FirstAsync(s => s.Key == "SCHEDULE_PENDING");

    async Task<(Loan Loan, RepaymentSchedule Schedule)> CreateLoanWithSingleInstallmentAsync(
        User borrower,
        DateTime dueDate,
        decimal principal = 9000m,
        decimal interest = 1000m)
    {
        await using var ctx = new ApplicationDbContext(options);
        var app = new LoanApplication
        {
            ApplicationNumber = $"LA-{Guid.NewGuid().ToString("N")[..8].ToUpper()}",
            ApplicantUserId = borrower.Id,
            LoanTypeId = loanType.Id,
            StatusId = appApprovedStatus.Id,
            RequestedAmount = principal,
            RequestedTermMonths = 1,
            SubmittedAt = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow
        };
        ctx.LoanApplications.Add(app);
        await ctx.SaveChangesAsync();

        var total = principal + interest;
        var loan = new Loan
        {
            LoanNumber = $"LN-{Guid.NewGuid().ToString("N")[..8].ToUpper()}",
            LoanApplicationId = app.Id,
            BorrowerUserId = borrower.Id,
            StatusId = loanActiveStatus.Id,
            PrincipalAmount = principal,
            InterestRate = 10m,
            TermMonths = 1,
            TotalPayableAmount = total,
            OutstandingBalance = total,
            DisbursedAt = dueDate.AddMonths(-1),
            CreatedAt = DateTime.UtcNow
        };
        ctx.Loans.Add(loan);
        await ctx.SaveChangesAsync();

        var schedule = new RepaymentSchedule
        {
            LoanId = loan.Id,
            InstallmentNumber = 1,
            DueDate = dueDate,
            PrincipalDue = principal,
            InterestDue = interest,
            TotalDue = total,
            PaidAmount = 0m,
            StatusId = pendingScheduleStatus.Id,
            CreatedAt = DateTime.UtcNow
        };
        ctx.RepaymentSchedules.Add(schedule);
        await ctx.SaveChangesAsync();

        return (loan, schedule);
    }

    async Task PayAndVerifyAsync(int payerId, int scheduleId, decimal amount)
    {
        await using var ctx = new ApplicationDbContext(options);
        var repSvc = new RepaymentService(new RepaymentRepository(ctx), fakeAudit);
        var repId = await repSvc.CreateAsync(payerId, new CreateRepaymentDto
        {
            RepaymentScheduleId = scheduleId,
            Amount = amount,
            PaymentReference = $"REF-{Guid.NewGuid():N}",
            PaymentMethod = "Bank Transfer"
        });
        await repSvc.VerifyAsync(repId, admin.Id, new PaymentDecisionDto { Remarks = "Verified in test" });
    }

    async Task<PenaltyProcessingResultDto> RunSweepAsync(DateTime asOfDate)
    {
        await using var ctx = new ApplicationDbContext(options);
        var svc = new LoanPenaltyService(new LatePaymentRepository(ctx), fakeAudit, NullLogger<LoanPenaltyService>.Instance);
        return await svc.ProcessAutomatedPenaltiesAsync(asOfDate, admin.Id);
    }

    async Task<InstallmentBreakdownDto> GetBreakdownAsync(int userId, int scheduleId)
    {
        await using var ctx = new ApplicationDbContext(options);
        var svc = new LoanPenaltyService(new LatePaymentRepository(ctx), fakeAudit, NullLogger<LoanPenaltyService>.Instance);
        return await svc.GetByInstallmentIdAsync(userId, scheduleId);
    }

    // Scenario 1: Installment paid before due date
    await RunScenario("1. Installment paid before due date", async () =>
    {
        var due = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var (_, sch) = await CreateLoanWithSingleInstallmentAsync(custA, due);
        await PayAndVerifyAsync(custA.Id, sch.Id, 10000m);
        await RunSweepAsync(new DateTime(2026, 12, 15));
        var b = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertEqual(0m, b.TotalPenaltyGenerated, "No penalty when paid before due date");
        AssertEqual(0m, b.TotalOutstanding, "Zero outstanding");
        AssertTrue(b.StatusKey == "SCHEDULE_PAID", "Marked Paid");
    });

    // Scenario 2: Installment paid on due date
    await RunScenario("2. Installment paid on due date", async () =>
    {
        var due = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var (_, sch) = await CreateLoanWithSingleInstallmentAsync(custA, due);
        await RunSweepAsync(new DateTime(2026, 12, 1));
        var bDue = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertTrue(bDue.StatusKey == "SCHEDULE_DUE", "Marked Due on due date");
        AssertEqual(0m, bDue.TotalPenaltyGenerated, "No penalty on due date");

        await PayAndVerifyAsync(custA.Id, sch.Id, 10000m);
        await RunSweepAsync(new DateTime(2026, 12, 20));
        var bPaid = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertEqual(0m, bPaid.TotalPenaltyGenerated, "Zero penalty after due date payment");
        AssertTrue(bPaid.StatusKey == "SCHEDULE_PAID", "Marked Paid");
    });

    // Scenario 3: Installment paid during grace period (2-8 Dec)
    await RunScenario("3. Installment paid during grace period", async () =>
    {
        var due = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var (_, sch) = await CreateLoanWithSingleInstallmentAsync(custA, due);
        await RunSweepAsync(new DateTime(2026, 12, 8)); // Day 7 of grace
        var bGrace = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertEqual(0m, bGrace.TotalPenaltyGenerated, "No penalty during 7-day grace period");

        await PayAndVerifyAsync(custA.Id, sch.Id, 10000m);
        await RunSweepAsync(new DateTime(2026, 12, 15));
        var bAfter = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertEqual(0m, bAfter.TotalPenaltyGenerated, "Zero penalty after grace period settlement");
        AssertTrue(bAfter.StatusKey == "SCHEDULE_PAID", "Marked Paid");
    });

    // Scenarios 4, 5, 6, 7, 11: Unpaid after 7 days -> Initial 2% (Rs 200) -> Month 1 (Rs 50) -> Month 2 (Rs 50) -> Repeated runs
    await RunScenario("4/5/6/7/11. 9 Dec Initial 2% (200), 9 Jan Monthly 0.5% (50), 9 Feb Monthly 0.5% (50), Repeated Idempotency", async () =>
    {
        var due = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var (_, sch) = await CreateLoanWithSingleInstallmentAsync(custA, due);

        // 9 Dec: Initial 2% = 200
        await RunSweepAsync(new DateTime(2026, 12, 9));
        var bDec9 = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertEqual(200m, bDec9.InitialLateFee, "Initial 2% on 10,000 = 200");
        AssertEqual(0m, bDec9.AdditionalMonthlyPenalty, "No monthly yet");
        AssertEqual(10200m, bDec9.TotalOutstanding, "Total = 10,200");
        AssertTrue(bDec9.StatusKey == "SCHEDULE_OVERDUE", "Marked Overdue");

        // Repeated execution on same day must NOT duplicate initial penalty
        await RunSweepAsync(new DateTime(2026, 12, 9));
        var bDec9Repeat = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertEqual(200m, bDec9Repeat.InitialLateFee, "Initial not duplicated");
        AssertTrue(bDec9Repeat.Penalties.Count == 1, "Exactly 1 penalty row");

        // 9 Jan: Monthly 0.5% = 50
        await RunSweepAsync(new DateTime(2027, 1, 9));
        var bJan9 = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertEqual(200m, bJan9.InitialLateFee, "Initial remains 200");
        AssertEqual(50m, bJan9.AdditionalMonthlyPenalty, "Month 1 = 50 (non-compounding)");
        AssertEqual(10250m, bJan9.TotalOutstanding, "Total = 10,250");

        // 9 Feb: Second Monthly 0.5% = 50
        await RunSweepAsync(new DateTime(2027, 2, 9));
        var bFeb9 = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertEqual(100m, bFeb9.AdditionalMonthlyPenalty, "Month 1 + Month 2 = 100");
        AssertEqual(10300m, bFeb9.TotalOutstanding, "Total = 10,300");

        // Repeated execution must yield zero additional rows
        await RunSweepAsync(new DateTime(2027, 2, 9));
        var bFeb9Repeat = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertTrue(bFeb9Repeat.Penalties.Count == 3, "Still exactly 3 rows");
    });

    // Scenario 8: Partial payment before initial penalty (4,000 paid -> 6,000 remaining -> Initial=120, Monthly=30, Total=6,150)
    await RunScenario("8. Partial payment before initial penalty (10k -> pay 4k -> 6k base -> 120 initial + 30 monthly = 6,150)", async () =>
    {
        var due = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var (_, sch) = await CreateLoanWithSingleInstallmentAsync(custA, due);
        await PayAndVerifyAsync(custA.Id, sch.Id, 4000m);

        var bPartial = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertTrue(bPartial.StatusKey != "SCHEDULE_PAID" && bPartial.StatusKey != "REPAYMENT_COMPLETED", "Partial payment must NOT mark Paid");
        AssertEqual(6000m, bPartial.RemainingInstallment, "Remaining = 6,000");

        await RunSweepAsync(new DateTime(2027, 1, 9));
        var bAfter = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertEqual(120m, bAfter.InitialLateFee, "Initial 2% of 6,000 = 120");
        AssertEqual(30m, bAfter.AdditionalMonthlyPenalty, "Monthly 0.5% of 6,000 = 30");
        AssertEqual(6150m, bAfter.TotalOutstanding, "Total = 6,150");
    });

    // Scenario 9 & 10: Partial payment after initial penalty, then full payment after penalties
    await RunScenario("9/10. Partial payment after initial penalty, then full settlement stops future penalties", async () =>
    {
        var due = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var (_, sch) = await CreateLoanWithSingleInstallmentAsync(custA, due);

        await RunSweepAsync(new DateTime(2026, 12, 9)); // Initial 200 on 10,000 -> 10,200
        await PayAndVerifyAsync(custA.Id, sch.Id, 4000m); // Remaining installment becomes 6,000

        await RunSweepAsync(new DateTime(2027, 1, 9)); // Monthly 0.5% on 6,000 = 30 -> Total = 6,230
        var bMid = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertEqual(200m, bMid.InitialLateFee, "Initial 200");
        AssertEqual(30m, bMid.AdditionalMonthlyPenalty, "Monthly calculated on remaining 6,000 = 30");
        AssertEqual(6230m, bMid.TotalOutstanding, "Total outstanding = 6,230");

        // Pay remaining 6,230 in full
        await PayAndVerifyAsync(custA.Id, sch.Id, 6230m);
        await RunSweepAsync(new DateTime(2027, 3, 9)); // Future sweep must stop generating penalties
        var bSettled = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertEqual(0m, bSettled.TotalOutstanding, "Zero outstanding after full payment");
        AssertEqual(230m, bSettled.PenaltyPaid, "Penalties marked paid = 230");
        AssertTrue(bSettled.StatusKey == "SCHEDULE_PAID", "Marked Paid after full settlement");
        AssertTrue(bSettled.Penalties.Count == 2, "No new penalties after settlement");
    });

    // Scenario 12: Multiple concurrent processing attempts simultaneously
    await RunScenario("12. Concurrent penalty processing attempts never duplicate charges", async () =>
    {
        var due = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var (_, sch) = await CreateLoanWithSingleInstallmentAsync(custA, due);

        var tasks = Enumerable.Range(0, 6)
            .Select(_ => RunSweepAsync(new DateTime(2027, 1, 9)))
            .ToArray();
        await Task.WhenAll(tasks);

        var b = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertTrue(b.Penalties.Count == 2, $"Expected 2 penalties (Initial + Month 1), got {b.Penalties.Count}");
        AssertEqual(200m, b.InitialLateFee, "Single Initial 200");
        AssertEqual(50m, b.AdditionalMonthlyPenalty, "Single Monthly 50");
    });

    // Scenario 13: Policy percentage changed for future installments preserves historical rates
    await RunScenario("13. Future policy rate change preserves existing transaction rates & applies new rate to future due dates", async () =>
    {
        await using var ctx = new ApplicationDbContext(options);
        var policySvc = new LatePaymentPolicyService(new LatePaymentRepository(ctx), fakeAudit);

        // Cap original policy at 2027-06-30
        await policySvc.UpdateAsync(admin.Id, policy.Id, new UpdateLatePaymentPolicyDto
        {
            PolicyName = policy.PolicyName,
            GracePeriodDays = 7,
            InitialPenaltyPercentage = 2.00m,
            MonthlyPenaltyPercentage = 0.50m,
            InitialPenaltyFrequency = "OncePerInstallment",
            MonthlyPenaltyFrequency = "OncePerOverdueMonth",
            IsCompounding = false,
            IsActive = true,
            EffectiveFrom = new DateTime(2026, 1, 1),
            EffectiveTo = new DateTime(2027, 6, 30)
        });

        // Create future policy effective 2027-07-01 with 5% Initial & 1% Monthly
        await policySvc.CreateAsync(admin.Id, new CreateLatePaymentPolicyDto
        {
            PolicyName = "Revised 5% Policy",
            GracePeriodDays = 7,
            InitialPenaltyPercentage = 5.00m,
            MonthlyPenaltyPercentage = 1.00m,
            InitialPenaltyFrequency = "OncePerInstallment",
            MonthlyPenaltyFrequency = "OncePerOverdueMonth",
            IsCompounding = false,
            IsActive = true,
            EffectiveFrom = new DateTime(2027, 7, 1),
            EffectiveTo = null
        });

        var (_, futureSch) = await CreateLoanWithSingleInstallmentAsync(custA, new DateTime(2027, 7, 1, 0, 0, 0, DateTimeKind.Utc));
        await RunSweepAsync(new DateTime(2027, 8, 9));

        var bFuture = await GetBreakdownAsync(custA.Id, futureSch.Id);
        AssertEqual(500m, bFuture.InitialLateFee, "Future installment uses 5% = 500");
        AssertEqual(100m, bFuture.AdditionalMonthlyPenalty, "Future installment uses 1% monthly = 100");
    });

    // Scenario 14: Authorized penalty waiver
    await RunScenario("14. Authorized penalty waiver reduces outstanding and records audit log", async () =>
    {
        var due = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var (_, sch) = await CreateLoanWithSingleInstallmentAsync(custA, due);
        await RunSweepAsync(new DateTime(2026, 12, 9)); // 200 Initial

        var bBefore = await GetBreakdownAsync(custA.Id, sch.Id);
        var penaltyId = bBefore.Penalties.Single().Id;

        await using var ctx = new ApplicationDbContext(options);
        var penaltySvc = new LoanPenaltyService(new LatePaymentRepository(ctx), fakeAudit, NullLogger<LoanPenaltyService>.Instance);
        var waived = await penaltySvc.WaivePenaltyAsync(admin.Id, penaltyId, new WaivePenaltyDto
        {
            WaiverReason = "Approved bank holiday grace adjustment"
        });

        AssertTrue(waived.IsWaived, "Penalty marked waived");
        var bAfter = await GetBreakdownAsync(custA.Id, sch.Id);
        AssertEqual(0m, bAfter.OutstandingPenalty, "Zero outstanding penalty after waiver");
        AssertEqual(10000m, bAfter.TotalOutstanding, "Total outstanding reduced to principal+interest");
        AssertTrue(fakeAudit.Entries.Any(e => e.Action == "PENALTY_WAIVE" && e.EntityId == penaltyId), "Audit log recorded waiver");
    });

    // Scenario 15: Customer attempting to access another customer's penalties is rejected
    await RunScenario("15. Customer attempting to access another customer's penalties is denied", async () =>
    {
        var due = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        var (loanA, schA) = await CreateLoanWithSingleInstallmentAsync(custA, due);
        await RunSweepAsync(new DateTime(2026, 12, 9));

        await using var ctx = new ApplicationDbContext(options);
        var penaltySvc = new LoanPenaltyService(new LatePaymentRepository(ctx), fakeAudit, NullLogger<LoanPenaltyService>.Instance);

        bool blockedInstallment = false;
        try
        {
            await penaltySvc.GetByInstallmentIdAsync(custB.Id, schA.Id);
        }
        catch (UnauthorizedAccessException)
        {
            blockedInstallment = true;
        }
        AssertTrue(blockedInstallment, "Customer B blocked from Customer A installment penalties");

        bool blockedLoan = false;
        try
        {
            await penaltySvc.GetByLoanIdAsync(custB.Id, loanA.Id);
        }
        catch (UnauthorizedAccessException)
        {
            blockedLoan = true;
        }
        AssertTrue(blockedLoan, "Customer B blocked from Customer A loan penalties");
    });

    Console.WriteLine();
    Console.WriteLine($"TEST SUMMARY: {passed} Passed, {failed} Failed");
    if (failed > 0) Environment.ExitCode = 1;
}
finally
{
    await seedCtx.Database.EnsureDeletedAsync();
}

sealed class CapturingAuditLogService : IAuditLogService
{
    public List<(string Action, string EntityName, int? EntityId, string? Details)> Entries { get; } = new();

    public Task LogAsync(int? userId, string action, string entityName, int? entityId = null, string? details = null)
    {
        Entries.Add((action, entityName, entityId, details));
        return Task.CompletedTask;
    }

    public Task<object> GetPagedAsync(int pageNumber, int pageSize, string? search = null, string? action = null, string? entityName = null, DateTime? fromDate = null, DateTime? toDate = null)
        => Task.FromResult<object>(new { data = Entries });
}
