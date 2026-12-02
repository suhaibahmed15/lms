using LMS.Application.DTO.LatePayment;
using LMS.Application.Repositories.Interfaces;
using LMS.Application.Services.Interfaces;
using LMS.Domain.Entities;
using Microsoft.Extensions.Logging;

namespace LMS.Infrastructure.BusinessLogic;

public class LoanPenaltyService : ILoanPenaltyService
{
    private static readonly SemaphoreSlim ProcessingLock = new(1, 1);

    private readonly ILatePaymentRepository _repository;
    private readonly IAuditLogService _auditLogService;
    private readonly ILogger<LoanPenaltyService> _logger;

    public LoanPenaltyService(
        ILatePaymentRepository repository,
        IAuditLogService auditLogService,
        ILogger<LoanPenaltyService> logger)
    {
        _repository = repository;
        _auditLogService = auditLogService;
        _logger = logger;
    }

    public async Task<PenaltyProcessingResultDto> ProcessAutomatedPenaltiesAsync(
        DateTime? asOfDate = null,
        int? triggeredByUserId = null)
    {
        var processingDay = (asOfDate ?? DateTime.UtcNow).Date;
        var result = new PenaltyProcessingResultDto
        {
            ProcessedDate = processingDay
        };

        await ProcessingLock.WaitAsync();
        try
        {
            await _repository.BeginSerializableTransactionAsync();

            try
            {
                var dueStatus = await _repository.GetStatusByKeyAsync("SCHEDULE_DUE", "RepaymentSchedule");
                var partialStatus = await _repository.GetStatusByKeyAsync("SCHEDULE_PARTIALLY_PAID", "RepaymentSchedule");
                var overdueStatus = await _repository.GetStatusByKeyAsync("SCHEDULE_OVERDUE", "RepaymentSchedule");
                var paidStatus = await _repository.GetStatusByKeyAsync("SCHEDULE_PAID", "RepaymentSchedule");

                var schedules = await _repository.GetSchedulesEligibleForProcessingAsync(processingDay);
                result.InstallmentsEvaluated = schedules.Count;

                foreach (var schedule in schedules)
                {
                    var remainingInstallment = decimal.Round(
                        Math.Max(0m, schedule.TotalDue - schedule.PaidAmount),
                        2,
                        MidpointRounding.AwayFromZero);

                    var unpaidPenalties = schedule.PenaltyTransactions
                        .Where(p => !p.IsDeleted && !p.IsPaid && !p.IsWaived)
                        .Sum(p => Math.Max(0m, p.PenaltyAmount - p.PaidAmount));

                    // Stop future penalty generation when principal+interest installment is fully settled
                    if (remainingInstallment <= 0m)
                    {
                        if (unpaidPenalties <= 0m && paidStatus != null && schedule.StatusId != paidStatus.Id)
                        {
                            schedule.StatusId = paidStatus.Id;
                            schedule.PaidAt ??= DateTime.UtcNow;
                            schedule.UpdatedAt = DateTime.UtcNow;
                        }

                        result.SkippedAlreadyProcessedOrPaid++;
                        continue;
                    }

                    var policy = await _repository.GetApplicablePolicyAsync(schedule.DueDate);
                    if (policy == null)
                    {
                        result.SkippedAlreadyProcessedOrPaid++;
                        continue;
                    }

                    var dueDate = schedule.DueDate.Date;
                    var graceExpirationDate = dueDate.AddDays(policy.GracePeriodDays);
                    var firstPenaltyDate = graceExpirationDate.AddDays(1);

                    // Stage 1 & Stage 2: Installment reached DueDate and is still within Grace Period
                    if (processingDay <= graceExpirationDate)
                    {
                        if (schedule.PaidAmount > 0m && partialStatus != null && schedule.StatusId != partialStatus.Id)
                        {
                            schedule.StatusId = partialStatus.Id;
                            schedule.UpdatedAt = DateTime.UtcNow;
                        }
                        else if (schedule.PaidAmount == 0m && dueStatus != null &&
                                 schedule.StatusId != dueStatus.Id &&
                                 schedule.Status.Key != "SCHEDULE_DUE")
                        {
                            schedule.StatusId = dueStatus.Id;
                            schedule.UpdatedAt = DateTime.UtcNow;
                            result.MarkedDueCount++;
                        }

                        continue;
                    }

                    // Stage 3: Grace period expired -> mark installment Overdue
                    if (overdueStatus != null && schedule.StatusId != overdueStatus.Id)
                    {
                        schedule.StatusId = overdueStatus.Id;
                        schedule.UpdatedAt = DateTime.UtcNow;
                        result.MarkedOverdueCount++;
                    }

                    // Stage 3: One-time Initial Penalty (e.g. 2% on RemainingUnpaidAmount)
                    var hasInitial = schedule.PenaltyTransactions.Any(p => !p.IsDeleted && p.PenaltyType == "Initial")
                        || await _repository.PenaltyExistsAsync(schedule.Id, "Initial", "INITIAL");

                    if (!hasInitial && policy.InitialPenaltyPercentage > 0m)
                    {
                        var initialAmount = decimal.Round(
                            remainingInstallment * (policy.InitialPenaltyPercentage / 100m),
                            2,
                            MidpointRounding.AwayFromZero);

                        if (initialAmount > 0m)
                        {
                            var penaltyTx = new LoanPenaltyTransaction
                            {
                                LoanId = schedule.LoanId,
                                RepaymentScheduleId = schedule.Id,
                                PolicyId = policy.Id,
                                PenaltyType = "Initial",
                                PenaltyRate = policy.InitialPenaltyPercentage,
                                CalculationBaseAmount = remainingInstallment,
                                PenaltyAmount = initialAmount,
                                PaidAmount = 0m,
                                BillingPeriod = "INITIAL",
                                AppliedDate = firstPenaltyDate,
                                IsPaid = false,
                                IsWaived = false,
                                CreatedAt = DateTime.UtcNow,
                                CreatedBy = triggeredByUserId,
                                IsDeleted = false
                            };

                            await _repository.AddPenaltyAsync(penaltyTx);
                            schedule.PenaltyTransactions.Add(penaltyTx);

                            schedule.Loan.OutstandingBalance = decimal.Round(
                                schedule.Loan.OutstandingBalance + initialAmount,
                                2,
                                MidpointRounding.AwayFromZero);
                            schedule.Loan.UpdatedAt = DateTime.UtcNow;

                            result.InitialPenaltiesCreated++;
                            result.TotalPenaltyAmountCreated += initialAmount;
                        }
                    }

                    // Stage 4: Subsequent Monthly Penalties (e.g. 0.5% per overdue month on RemainingUnpaidAmount, never compounding)
                    if (policy.MonthlyPenaltyPercentage > 0m)
                    {
                        for (int monthIndex = 1; ; monthIndex++)
                        {
                            var cycleDate = firstPenaltyDate.AddMonths(monthIndex);
                            if (cycleDate > processingDay)
                                break;

                            var billingPeriod = $"MONTH_{monthIndex}";
                            var hasMonthly = schedule.PenaltyTransactions.Any(p =>
                                    !p.IsDeleted &&
                                    p.PenaltyType == "Monthly" &&
                                    p.BillingPeriod == billingPeriod)
                                || await _repository.PenaltyExistsAsync(schedule.Id, "Monthly", billingPeriod);

                            if (hasMonthly)
                                continue;

                            var monthlyAmount = decimal.Round(
                                remainingInstallment * (policy.MonthlyPenaltyPercentage / 100m),
                                2,
                                MidpointRounding.AwayFromZero);

                            if (monthlyAmount <= 0m)
                                continue;

                            var monthlyTx = new LoanPenaltyTransaction
                            {
                                LoanId = schedule.LoanId,
                                RepaymentScheduleId = schedule.Id,
                                PolicyId = policy.Id,
                                PenaltyType = "Monthly",
                                PenaltyRate = policy.MonthlyPenaltyPercentage,
                                CalculationBaseAmount = remainingInstallment,
                                PenaltyAmount = monthlyAmount,
                                PaidAmount = 0m,
                                BillingPeriod = billingPeriod,
                                AppliedDate = cycleDate,
                                IsPaid = false,
                                IsWaived = false,
                                CreatedAt = DateTime.UtcNow,
                                CreatedBy = triggeredByUserId,
                                IsDeleted = false
                            };

                            await _repository.AddPenaltyAsync(monthlyTx);
                            schedule.PenaltyTransactions.Add(monthlyTx);

                            schedule.Loan.OutstandingBalance = decimal.Round(
                                schedule.Loan.OutstandingBalance + monthlyAmount,
                                2,
                                MidpointRounding.AwayFromZero);
                            schedule.Loan.UpdatedAt = DateTime.UtcNow;

                            result.MonthlyPenaltiesCreated++;
                            result.TotalPenaltyAmountCreated += monthlyAmount;
                        }
                    }
                }

                await _repository.SaveChangesAsync();
                await _repository.CommitTransactionAsync();

                if (result.InitialPenaltiesCreated > 0 || result.MonthlyPenaltiesCreated > 0 || triggeredByUserId.HasValue)
                {
                    await _auditLogService.LogAsync(
                        triggeredByUserId,
                        triggeredByUserId.HasValue ? "PENALTY_PROCESS_MANUAL" : "PENALTY_PROCESS_AUTO",
                        "LoanPenaltyTransaction",
                        null,
                        $"Processed overdue installments as of {processingDay:yyyy-MM-dd}. Evaluated={result.InstallmentsEvaluated}, InitialCreated={result.InitialPenaltiesCreated}, MonthlyCreated={result.MonthlyPenaltiesCreated}, TotalAmount={result.TotalPenaltyAmountCreated:0.00}.");
                }

                return result;
            }
            catch (Exception ex)
            {
                await _repository.RollbackTransactionAsync();
                _logger.LogError(ex, "Automated penalty processing failed for {ProcessingDate}", processingDay);
                throw;
            }
        }
        finally
        {
            ProcessingLock.Release();
        }
    }

    public async Task<List<PenaltyTransactionResponseDto>> GetAllPenaltiesAsync(
        int userId,
        int? loanId = null,
        int? scheduleId = null,
        string? penaltyType = null,
        string? status = null,
        string? search = null)
    {
        var (roleKey, borrowerId, officerId) = await ResolveScopeAsync(userId);

        if (loanId.HasValue)
            await EnsureLoanAccessAsync(userId, roleKey, loanId.Value);

        if (scheduleId.HasValue)
            await EnsureScheduleAccessAsync(userId, roleKey, scheduleId.Value);

        var items = await _repository.GetPenaltiesAsync(
            borrowerId, officerId, loanId, scheduleId, penaltyType, status, search);

        return items.Select(MapPenaltyToDto).ToList();
    }

    public async Task<List<PenaltyTransactionResponseDto>> GetByLoanIdAsync(int userId, int loanId)
    {
        var (roleKey, borrowerId, officerId) = await ResolveScopeAsync(userId);
        await EnsureLoanAccessAsync(userId, roleKey, loanId);

        var items = await _repository.GetPenaltiesAsync(
            borrowerId, officerId, loanId, null, null, null, null);

        return items.Select(MapPenaltyToDto).ToList();
    }

    public async Task<InstallmentBreakdownDto> GetByInstallmentIdAsync(int userId, int scheduleId)
    {
        var (roleKey, _, _) = await ResolveScopeAsync(userId);
        var schedule = await _repository.GetScheduleWithPenaltiesAsync(scheduleId)
            ?? throw new KeyNotFoundException("Repayment installment schedule not found.");

        EnsureScheduleAccess(userId, roleKey, schedule);

        var policy = await _repository.GetApplicablePolicyAsync(schedule.DueDate);
        var graceDays = policy?.GracePeriodDays ?? 7;
        var graceExpiration = schedule.DueDate.Date.AddDays(graceDays);
        var today = DateTime.UtcNow.Date;
        var daysOverdue = (schedule.Status.Key == "SCHEDULE_PAID" || schedule.Status.Key == "REPAYMENT_COMPLETED")
            ? 0
            : Math.Max(0, (today - schedule.DueDate.Date).Days);

        var activePenalties = schedule.PenaltyTransactions.Where(p => !p.IsDeleted).ToList();
        var initialLateFee = activePenalties
            .Where(p => p.PenaltyType == "Initial" && !p.IsWaived)
            .Sum(p => p.PenaltyAmount);
        var monthlyPenalties = activePenalties
            .Where(p => p.PenaltyType == "Monthly" && !p.IsWaived)
            .Sum(p => p.PenaltyAmount);
        var totalGenerated = activePenalties.Sum(p => p.PenaltyAmount);
        var penaltyPaid = activePenalties.Where(p => !p.IsWaived).Sum(p => p.PaidAmount);
        var penaltyWaived = activePenalties.Where(p => p.IsWaived).Sum(p => p.PenaltyAmount - p.PaidAmount);
        var outstandingPenalty = activePenalties
            .Where(p => !p.IsPaid && !p.IsWaived)
            .Sum(p => Math.Max(0m, p.PenaltyAmount - p.PaidAmount));

        var remainingInstallment = decimal.Round(
            Math.Max(0m, schedule.TotalDue - schedule.PaidAmount),
            2,
            MidpointRounding.AwayFromZero);

        return new InstallmentBreakdownDto
        {
            RepaymentScheduleId = schedule.Id,
            LoanId = schedule.LoanId,
            LoanNumber = schedule.Loan.LoanNumber,
            InstallmentNumber = schedule.InstallmentNumber,
            DueDate = schedule.DueDate,
            GracePeriodDays = graceDays,
            GracePeriodExpirationDate = graceExpiration,
            OriginalInstallment = schedule.TotalDue,
            AmountPaid = schedule.PaidAmount,
            RemainingInstallment = remainingInstallment,
            InitialLateFee = initialLateFee,
            AdditionalMonthlyPenalty = monthlyPenalties,
            TotalPenaltyGenerated = totalGenerated,
            PenaltyPaid = penaltyPaid,
            PenaltyWaived = penaltyWaived,
            OutstandingPenalty = outstandingPenalty,
            TotalOutstanding = remainingInstallment + outstandingPenalty,
            DaysOverdue = daysOverdue,
            StatusName = schedule.Status?.Name ?? string.Empty,
            StatusKey = schedule.Status?.Key ?? string.Empty,
            Penalties = activePenalties
                .OrderBy(p => p.AppliedDate)
                .ThenBy(p => p.Id)
                .Select(MapPenaltyToDto)
                .ToList()
        };
    }

    public async Task<List<OverdueInstallmentResponseDto>> GetOverdueInstallmentsAsync(
        int userId,
        int? loanId = null,
        string? search = null)
    {
        var (roleKey, borrowerId, officerId) = await ResolveScopeAsync(userId);
        if (loanId.HasValue)
            await EnsureLoanAccessAsync(userId, roleKey, loanId.Value);

        var schedules = await _repository.GetOverdueInstallmentsAsync(borrowerId, officerId, loanId, search);
        var today = DateTime.UtcNow.Date;
        var results = new List<OverdueInstallmentResponseDto>();

        foreach (var s in schedules)
        {
            var policy = await _repository.GetApplicablePolicyAsync(s.DueDate);
            var graceDays = policy?.GracePeriodDays ?? 7;
            var graceExp = s.DueDate.Date.AddDays(graceDays);

            var activePenalties = s.PenaltyTransactions.Where(p => !p.IsDeleted).ToList();
            var initialPenalty = activePenalties
                .Where(p => p.PenaltyType == "Initial" && !p.IsWaived)
                .Sum(p => p.PenaltyAmount);
            var monthlyPenalties = activePenalties
                .Where(p => p.PenaltyType == "Monthly" && !p.IsWaived)
                .Sum(p => p.PenaltyAmount);
            var totalGenerated = activePenalties.Sum(p => p.PenaltyAmount);
            var penaltyPaid = activePenalties.Where(p => !p.IsWaived).Sum(p => p.PaidAmount);
            var penaltyWaived = activePenalties.Where(p => p.IsWaived).Sum(p => p.PenaltyAmount - p.PaidAmount);
            var outstandingPenalty = activePenalties
                .Where(p => !p.IsPaid && !p.IsWaived)
                .Sum(p => Math.Max(0m, p.PenaltyAmount - p.PaidAmount));

            var remainingInstallment = decimal.Round(Math.Max(0m, s.TotalDue - s.PaidAmount), 2, MidpointRounding.AwayFromZero);
            var daysOverdue = (s.Status?.Key == "SCHEDULE_PAID" || s.Status?.Key == "REPAYMENT_COMPLETED")
                ? 0
                : Math.Max(0, (today - s.DueDate.Date).Days);

            results.Add(new OverdueInstallmentResponseDto
            {
                RepaymentScheduleId = s.Id,
                LoanId = s.LoanId,
                LoanNumber = s.Loan.LoanNumber,
                BorrowerUserId = s.Loan.BorrowerUserId,
                CustomerName = s.Loan.BorrowerUser?.FullName ?? string.Empty,
                CustomerEmail = s.Loan.BorrowerUser?.Email ?? string.Empty,
                AssignedOfficerName = s.Loan.LoanApplication?.AssignedToUser?.FullName,
                InstallmentNumber = s.InstallmentNumber,
                DueDate = s.DueDate,
                GracePeriodDays = graceDays,
                GracePeriodExpirationDate = graceExp,
                OriginalInstallmentAmount = s.TotalDue,
                PrincipalDue = s.PrincipalDue,
                InterestDue = s.InterestDue,
                AmountPaid = s.PaidAmount,
                RemainingInstallmentAmount = remainingInstallment,
                InitialPenalty = initialPenalty,
                AdditionalMonthlyPenalties = monthlyPenalties,
                TotalPenaltyGenerated = totalGenerated,
                PenaltyPaid = penaltyPaid,
                PenaltyWaived = penaltyWaived,
                OutstandingPenalty = outstandingPenalty,
                TotalOutstandingAmount = remainingInstallment + outstandingPenalty,
                DaysOverdue = daysOverdue,
                PaymentStatus = s.Status?.Name ?? "Pending",
                StatusKey = s.Status?.Key ?? string.Empty,
                ApplicablePolicyName = policy?.PolicyName
            });
        }

        return results;
    }

    public async Task<PenaltySummaryDto> GetSummaryAsync(int userId, int? loanId = null)
    {
        var overdue = await GetOverdueInstallmentsAsync(userId, loanId);
        var penalties = await GetAllPenaltiesAsync(userId, loanId);

        return new PenaltySummaryDto
        {
            TotalOverdueInstallments = overdue.Count,
            TotalRemainingInstallmentAmount = overdue.Sum(x => x.RemainingInstallmentAmount),
            TotalInitialPenalties = penalties.Where(p => p.PenaltyType == "Initial" && !p.IsWaived).Sum(p => p.PenaltyAmount),
            TotalMonthlyPenalties = penalties.Where(p => p.PenaltyType == "Monthly" && !p.IsWaived).Sum(p => p.PenaltyAmount),
            TotalPenaltiesGenerated = penalties.Sum(p => p.PenaltyAmount),
            TotalPenaltiesPaid = penalties.Where(p => !p.IsWaived).Sum(p => p.PaidAmount),
            TotalPenaltiesWaived = penalties.Where(p => p.IsWaived).Sum(p => p.PenaltyAmount - p.PaidAmount),
            TotalOutstandingPenalties = penalties.Where(p => !p.IsPaid && !p.IsWaived).Sum(p => p.RemainingPenaltyAmount),
            TotalReceivableWithPenalties = overdue.Sum(x => x.TotalOutstandingAmount)
        };
    }

    public async Task<PenaltyTransactionResponseDto> WaivePenaltyAsync(
        int userId,
        int penaltyId,
        WaivePenaltyDto dto)
    {
        var user = await _repository.GetUserWithRoleAsync(userId)
            ?? throw new UnauthorizedAccessException("User not found or inactive.");

        var roleKey = user.Role.Key.ToUpperInvariant();
        if (roleKey != "ADMIN" && roleKey != "MANAGER")
            throw new UnauthorizedAccessException("Only Administrators and Managers can waive penalty charges.");

        if (string.IsNullOrWhiteSpace(dto.WaiverReason))
            throw new ArgumentException("Waiver reason is required.");

        var penalty = await _repository.GetPenaltyByIdAsync(penaltyId)
            ?? throw new KeyNotFoundException("Penalty transaction not found.");

        if (penalty.IsWaived)
            throw new InvalidOperationException("This penalty transaction has already been waived.");

        if (penalty.IsPaid)
            throw new InvalidOperationException("A fully paid penalty transaction cannot be waived.");

        var waivedAmount = decimal.Round(
            Math.Max(0m, penalty.PenaltyAmount - penalty.PaidAmount),
            2,
            MidpointRounding.AwayFromZero);

        penalty.IsWaived = true;
        penalty.WaivedBy = userId;
        penalty.WaivedAt = DateTime.UtcNow;
        penalty.WaiverReason = dto.WaiverReason.Trim();
        penalty.UpdatedAt = DateTime.UtcNow;
        penalty.UpdatedBy = userId;

        penalty.Loan.OutstandingBalance = decimal.Round(
            Math.Max(0m, penalty.Loan.OutstandingBalance - waivedAmount),
            2,
            MidpointRounding.AwayFromZero);
        penalty.Loan.UpdatedAt = DateTime.UtcNow;
        penalty.Loan.UpdatedBy = userId;

        // If installment principal+interest and all remaining penalties are now settled, mark installment Paid
        var schedule = penalty.RepaymentSchedule;
        var remainingInstallment = schedule.TotalDue - schedule.PaidAmount;
        var remainingUnpaidPenalties = schedule.PenaltyTransactions
            .Where(pt => !pt.IsDeleted && pt.Id != penalty.Id && !pt.IsPaid && !pt.IsWaived)
            .Sum(pt => Math.Max(0m, pt.PenaltyAmount - pt.PaidAmount));

        if (remainingInstallment <= 0m && remainingUnpaidPenalties <= 0m)
        {
            var paidStatus = await _repository.GetStatusByKeyAsync("SCHEDULE_PAID", "RepaymentSchedule");
            if (paidStatus != null)
            {
                schedule.StatusId = paidStatus.Id;
                schedule.PaidAt ??= DateTime.UtcNow;
                schedule.UpdatedAt = DateTime.UtcNow;
                schedule.UpdatedBy = userId;
            }
        }

        if (penalty.Loan.OutstandingBalance <= 0m)
        {
            var closedStatus = await _repository.GetStatusByKeyAsync("LOAN_CLOSED", "Loan");
            if (closedStatus != null)
            {
                penalty.Loan.StatusId = closedStatus.Id;
                penalty.Loan.ClosedAt ??= DateTime.UtcNow;
            }
        }

        await _repository.SaveChangesAsync();

        await _auditLogService.LogAsync(
            userId,
            "PENALTY_WAIVE",
            "LoanPenaltyTransaction",
            penalty.Id,
            $"Waived {penalty.PenaltyType} penalty #{penalty.Id} (Amount: {waivedAmount:0.00}) on Loan {penalty.Loan.LoanNumber} Installment #{schedule.InstallmentNumber}. Reason: {penalty.WaiverReason}");

        return MapPenaltyToDto(penalty);
    }

    private async Task<(string RoleKey, int? BorrowerId, int? OfficerId)> ResolveScopeAsync(int userId)
    {
        var user = await _repository.GetUserWithRoleAsync(userId)
            ?? throw new UnauthorizedAccessException("User not found or inactive.");

        var roleKey = user.Role.Key.ToUpperInvariant();
        if (roleKey == "CUSTOMER")
            return (roleKey, userId, null);

        if (roleKey == "OFFICER" || roleKey == "LOAN_OFFICER")
            return (roleKey, null, userId);

        if (roleKey == "ADMIN" || roleKey == "MANAGER")
            return (roleKey, null, null);

        throw new UnauthorizedAccessException("You are not authorized to access penalty information.");
    }

    private async Task EnsureLoanAccessAsync(int userId, string roleKey, int loanId)
    {
        var loan = await _repository.GetLoanWithSchedulesAndPenaltiesAsync(loanId)
            ?? throw new KeyNotFoundException("Loan not found.");

        if (roleKey == "CUSTOMER" && loan.BorrowerUserId != userId)
            throw new UnauthorizedAccessException("You can only access penalty details for your own loans.");

        if ((roleKey == "OFFICER" || roleKey == "LOAN_OFFICER") &&
            loan.LoanApplication != null &&
            loan.LoanApplication.AssignedToUserId != userId)
            throw new UnauthorizedAccessException("You can only access penalty details for loans assigned to you.");
    }

    private async Task EnsureScheduleAccessAsync(int userId, string roleKey, int scheduleId)
    {
        var schedule = await _repository.GetScheduleWithPenaltiesAsync(scheduleId)
            ?? throw new KeyNotFoundException("Repayment schedule installment not found.");

        EnsureScheduleAccess(userId, roleKey, schedule);
    }

    private static void EnsureScheduleAccess(int userId, string roleKey, RepaymentSchedule schedule)
    {
        if (roleKey == "CUSTOMER" && schedule.Loan.BorrowerUserId != userId)
            throw new UnauthorizedAccessException("You can only access penalty details for your own installments.");

        if ((roleKey == "OFFICER" || roleKey == "LOAN_OFFICER") &&
            schedule.Loan.LoanApplication != null &&
            schedule.Loan.LoanApplication.AssignedToUserId != userId)
            throw new UnauthorizedAccessException("You can only access penalty details for assigned loans.");
    }

    private static PenaltyTransactionResponseDto MapPenaltyToDto(LoanPenaltyTransaction pt)
    {
        var remaining = pt.IsWaived || pt.IsPaid
            ? 0m
            : decimal.Round(Math.Max(0m, pt.PenaltyAmount - pt.PaidAmount), 2, MidpointRounding.AwayFromZero);

        return new PenaltyTransactionResponseDto
        {
            Id = pt.Id,
            LoanId = pt.LoanId,
            LoanNumber = pt.Loan?.LoanNumber ?? string.Empty,
            RepaymentScheduleId = pt.RepaymentScheduleId,
            InstallmentNumber = pt.RepaymentSchedule?.InstallmentNumber ?? 0,
            CustomerUserId = pt.Loan?.BorrowerUserId ?? 0,
            CustomerName = pt.Loan?.BorrowerUser?.FullName ?? string.Empty,
            PolicyId = pt.PolicyId,
            PolicyName = pt.Policy?.PolicyName ?? string.Empty,
            PenaltyType = pt.PenaltyType,
            PenaltyRate = pt.PenaltyRate,
            CalculationBaseAmount = pt.CalculationBaseAmount,
            PenaltyAmount = pt.PenaltyAmount,
            PaidAmount = pt.PaidAmount,
            RemainingPenaltyAmount = remaining,
            BillingPeriod = pt.BillingPeriod,
            AppliedDate = pt.AppliedDate,
            IsPaid = pt.IsPaid,
            IsWaived = pt.IsWaived,
            WaivedBy = pt.WaivedBy,
            WaivedByName = pt.WaivedByUser?.FullName,
            WaivedAt = pt.WaivedAt,
            WaiverReason = pt.WaiverReason,
            CreatedAt = pt.CreatedAt
        };
    }
}
