using LMS.Application.Repositories.Interfaces;
using LMS.Domain.Entities;
using LMS.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using System.Data;

namespace LMS.Infrastructure.DataAccess;

public class LatePaymentRepository : ILatePaymentRepository
{
    private readonly ApplicationDbContext _context;
    private IDbContextTransaction? _transaction;

    public LatePaymentRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<User?> GetUserWithRoleAsync(int userId)
    {
        return await _context.Users
            .AsNoTracking()
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u =>
                u.Id == userId &&
                u.IsActive &&
                !u.IsDeleted &&
                u.Role != null &&
                u.Role.IsActive &&
                !u.Role.IsDeleted);
    }

    public async Task<List<LatePaymentPolicy>> GetAllPoliciesAsync()
    {
        return await _context.LatePaymentPolicies
            .AsNoTracking()
            .OrderByDescending(p => p.IsActive)
            .ThenByDescending(p => p.EffectiveFrom)
            .ThenByDescending(p => p.Id)
            .ToListAsync();
    }

    public async Task<LatePaymentPolicy?> GetPolicyByIdAsync(int id)
    {
        return await _context.LatePaymentPolicies
            .FirstOrDefaultAsync(p => p.Id == id && !p.IsDeleted);
    }

    public async Task<LatePaymentPolicy?> GetApplicablePolicyAsync(DateTime referenceDate)
    {
        var day = referenceDate.Date;

        var policy = await _context.LatePaymentPolicies
            .AsNoTracking()
            .Where(p =>
                !p.IsDeleted &&
                p.IsActive &&
                p.EffectiveFrom.Date <= day &&
                (p.EffectiveTo == null || p.EffectiveTo.Value.Date >= day))
            .OrderByDescending(p => p.EffectiveFrom)
            .ThenByDescending(p => p.Id)
            .FirstOrDefaultAsync();

        if (policy != null)
            return policy;

        // Fallback to earliest active policy if installment due date precedes policy EffectiveFrom
        return await _context.LatePaymentPolicies
            .AsNoTracking()
            .Where(p => !p.IsDeleted && p.IsActive)
            .OrderByDescending(p => p.EffectiveFrom)
            .ThenByDescending(p => p.Id)
            .FirstOrDefaultAsync();
    }

    public async Task<List<LatePaymentPolicy>> GetActiveOverlappingPoliciesAsync(
        DateTime effectiveFrom,
        DateTime? effectiveTo,
        int? excludeId = null)
    {
        var start = effectiveFrom.Date;
        var end = effectiveTo?.Date ?? DateTime.MaxValue.Date;

        return await _context.LatePaymentPolicies
            .AsNoTracking()
            .Where(p =>
                !p.IsDeleted &&
                p.IsActive &&
                (!excludeId.HasValue || p.Id != excludeId.Value) &&
                p.EffectiveFrom.Date <= end &&
                (p.EffectiveTo == null || p.EffectiveTo.Value.Date >= start))
            .ToListAsync();
    }

    public async Task AddPolicyAsync(LatePaymentPolicy policy)
    {
        await _context.LatePaymentPolicies.AddAsync(policy);
    }

    public async Task<List<RepaymentSchedule>> GetSchedulesEligibleForProcessingAsync(DateTime asOfDateUtc)
    {
        var dayEnd = asOfDateUtc.Date.AddDays(1).AddTicks(-1);

        return await _context.RepaymentSchedules
            .Include(s => s.Status)
            .Include(s => s.Loan)
                .ThenInclude(l => l.Status)
            .Include(s => s.PenaltyTransactions.Where(pt => !pt.IsDeleted))
            .Where(s =>
                !s.IsDeleted &&
                !s.Loan.IsDeleted &&
                s.Loan.Status.Key == "LOAN_ACTIVE" &&
                s.DueDate <= dayEnd &&
                s.Status.Key != "SCHEDULE_PAID" &&
                s.Status.Key != "REPAYMENT_COMPLETED")
            .OrderBy(s => s.DueDate)
            .ThenBy(s => s.Id)
            .ToListAsync();
    }

    public async Task<List<RepaymentSchedule>> GetOverdueInstallmentsAsync(
        int? borrowerUserId,
        int? assignedOfficerUserId,
        int? loanId,
        string? search)
    {
        var today = DateTime.UtcNow.Date;

        var query = _context.RepaymentSchedules
            .AsNoTracking()
            .Include(s => s.Status)
            .Include(s => s.Loan)
                .ThenInclude(l => l.BorrowerUser)
            .Include(s => s.Loan)
                .ThenInclude(l => l.Status)
            .Include(s => s.Loan)
                .ThenInclude(l => l.LoanApplication)
                    .ThenInclude(a => a.AssignedToUser)
            .Include(s => s.PenaltyTransactions.Where(pt => !pt.IsDeleted))
            .Where(s =>
                !s.IsDeleted &&
                !s.Loan.IsDeleted &&
                (s.Status.Key == "SCHEDULE_OVERDUE" ||
                 (s.DueDate < today &&
                  s.Status.Key != "SCHEDULE_PAID" &&
                  s.Status.Key != "REPAYMENT_COMPLETED") ||
                 s.PenaltyTransactions.Any(pt => !pt.IsDeleted && !pt.IsPaid && !pt.IsWaived)));

        if (borrowerUserId.HasValue)
            query = query.Where(s => s.Loan.BorrowerUserId == borrowerUserId.Value);

        if (assignedOfficerUserId.HasValue)
            query = query.Where(s =>
                s.Loan.LoanApplication != null &&
                s.Loan.LoanApplication.AssignedToUserId == assignedOfficerUserId.Value);

        if (loanId.HasValue)
            query = query.Where(s => s.LoanId == loanId.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(s =>
                s.Loan.LoanNumber.Contains(term) ||
                s.Loan.BorrowerUser.FullName.Contains(term) ||
                s.Loan.BorrowerUser.Email.Contains(term));
        }

        return await query
            .OrderBy(s => s.DueDate)
            .ThenBy(s => s.InstallmentNumber)
            .ToListAsync();
    }

    public async Task<RepaymentSchedule?> GetScheduleWithPenaltiesAsync(int scheduleId)
    {
        return await _context.RepaymentSchedules
            .AsNoTracking()
            .Include(s => s.Status)
            .Include(s => s.Loan)
                .ThenInclude(l => l.BorrowerUser)
            .Include(s => s.Loan)
                .ThenInclude(l => l.LoanApplication)
            .Include(s => s.PenaltyTransactions.Where(pt => !pt.IsDeleted))
                .ThenInclude(pt => pt.Policy)
            .Include(s => s.PenaltyTransactions.Where(pt => !pt.IsDeleted))
                .ThenInclude(pt => pt.WaivedByUser)
            .FirstOrDefaultAsync(s => s.Id == scheduleId && !s.IsDeleted && !s.Loan.IsDeleted);
    }

    public async Task<Loan?> GetLoanWithSchedulesAndPenaltiesAsync(int loanId)
    {
        return await _context.Loans
            .AsNoTracking()
            .Include(l => l.LoanApplication)
            .FirstOrDefaultAsync(l => l.Id == loanId && !l.IsDeleted);
    }

    public async Task<List<LoanPenaltyTransaction>> GetPenaltiesAsync(
        int? borrowerUserId,
        int? assignedOfficerUserId,
        int? loanId,
        int? scheduleId,
        string? penaltyType,
        string? statusFilter,
        string? search)
    {
        var query = _context.LoanPenaltyTransactions
            .AsNoTracking()
            .Include(pt => pt.Loan)
                .ThenInclude(l => l.BorrowerUser)
            .Include(pt => pt.Loan)
                .ThenInclude(l => l.LoanApplication)
            .Include(pt => pt.RepaymentSchedule)
            .Include(pt => pt.Policy)
            .Include(pt => pt.WaivedByUser)
            .Where(pt => !pt.IsDeleted && !pt.Loan.IsDeleted && !pt.RepaymentSchedule.IsDeleted);

        if (borrowerUserId.HasValue)
            query = query.Where(pt => pt.Loan.BorrowerUserId == borrowerUserId.Value);

        if (assignedOfficerUserId.HasValue)
            query = query.Where(pt =>
                pt.Loan.LoanApplication != null &&
                pt.Loan.LoanApplication.AssignedToUserId == assignedOfficerUserId.Value);

        if (loanId.HasValue)
            query = query.Where(pt => pt.LoanId == loanId.Value);

        if (scheduleId.HasValue)
            query = query.Where(pt => pt.RepaymentScheduleId == scheduleId.Value);

        if (!string.IsNullOrWhiteSpace(penaltyType))
        {
            var type = penaltyType.Trim();
            query = query.Where(pt => pt.PenaltyType == type);
        }

        if (!string.IsNullOrWhiteSpace(statusFilter))
        {
            var sf = statusFilter.Trim().ToUpperInvariant();
            if (sf == "PAID")
                query = query.Where(pt => pt.IsPaid);
            else if (sf == "WAIVED")
                query = query.Where(pt => pt.IsWaived);
            else if (sf == "UNPAID")
                query = query.Where(pt => !pt.IsPaid && !pt.IsWaived);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(pt =>
                pt.Loan.LoanNumber.Contains(term) ||
                pt.Loan.BorrowerUser.FullName.Contains(term) ||
                pt.BillingPeriod.Contains(term));
        }

        return await query
            .OrderByDescending(pt => pt.AppliedDate)
            .ThenByDescending(pt => pt.Id)
            .ToListAsync();
    }

    public async Task<LoanPenaltyTransaction?> GetPenaltyByIdAsync(int penaltyId)
    {
        return await _context.LoanPenaltyTransactions
            .Include(pt => pt.Loan)
                .ThenInclude(l => l.BorrowerUser)
            .Include(pt => pt.RepaymentSchedule)
                .ThenInclude(rs => rs.Status)
            .Include(pt => pt.RepaymentSchedule)
                .ThenInclude(rs => rs.PenaltyTransactions.Where(x => !x.IsDeleted))
            .Include(pt => pt.Policy)
            .Include(pt => pt.WaivedByUser)
            .FirstOrDefaultAsync(pt => pt.Id == penaltyId && !pt.IsDeleted);
    }

    public async Task<bool> PenaltyExistsAsync(int scheduleId, string penaltyType, string billingPeriod)
    {
        return await _context.LoanPenaltyTransactions
            .AnyAsync(pt =>
                !pt.IsDeleted &&
                pt.RepaymentScheduleId == scheduleId &&
                pt.PenaltyType == penaltyType &&
                (penaltyType == "Initial" || pt.BillingPeriod == billingPeriod));
    }

    public async Task AddPenaltyAsync(LoanPenaltyTransaction transaction)
    {
        await _context.LoanPenaltyTransactions.AddAsync(transaction);
    }

    public async Task<Status?> GetStatusByKeyAsync(string key, string category)
    {
        return await _context.Statuses
            .FirstOrDefaultAsync(s =>
                s.Key == key &&
                s.Category == category &&
                s.IsActive &&
                !s.IsDeleted);
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }

    public async Task BeginSerializableTransactionAsync()
    {
        if (_transaction != null) return;
        _transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
    }

    public async Task CommitTransactionAsync()
    {
        if (_transaction != null)
        {
            await _transaction.CommitAsync();
            await _transaction.DisposeAsync();
            _transaction = null;
        }
    }

    public async Task RollbackTransactionAsync()
    {
        if (_transaction != null)
        {
            await _transaction.RollbackAsync();
            await _transaction.DisposeAsync();
            _transaction = null;
        }
    }
}
