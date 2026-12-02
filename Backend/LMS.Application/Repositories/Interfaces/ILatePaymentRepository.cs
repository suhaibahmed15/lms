using LMS.Domain.Entities;

namespace LMS.Application.Repositories.Interfaces;

public interface ILatePaymentRepository
{
    Task<User?> GetUserWithRoleAsync(int userId);
    Task<List<LatePaymentPolicy>> GetAllPoliciesAsync();
    Task<LatePaymentPolicy?> GetPolicyByIdAsync(int id);
    Task<LatePaymentPolicy?> GetApplicablePolicyAsync(DateTime referenceDate);
    Task<List<LatePaymentPolicy>> GetActiveOverlappingPoliciesAsync(DateTime effectiveFrom, DateTime? effectiveTo, int? excludeId = null);
    Task AddPolicyAsync(LatePaymentPolicy policy);

    Task<List<RepaymentSchedule>> GetSchedulesEligibleForProcessingAsync(DateTime asOfDateUtc);
    Task<List<RepaymentSchedule>> GetOverdueInstallmentsAsync(int? borrowerUserId, int? assignedOfficerUserId, int? loanId, string? search);
    Task<RepaymentSchedule?> GetScheduleWithPenaltiesAsync(int scheduleId);
    Task<Loan?> GetLoanWithSchedulesAndPenaltiesAsync(int loanId);

    Task<List<LoanPenaltyTransaction>> GetPenaltiesAsync(int? borrowerUserId, int? assignedOfficerUserId, int? loanId, int? scheduleId, string? penaltyType, string? statusFilter, string? search);
    Task<LoanPenaltyTransaction?> GetPenaltyByIdAsync(int penaltyId);
    Task<bool> PenaltyExistsAsync(int scheduleId, string penaltyType, string billingPeriod);
    Task AddPenaltyAsync(LoanPenaltyTransaction transaction);

    Task<Status?> GetStatusByKeyAsync(string key, string category);
    Task SaveChangesAsync();

    Task BeginSerializableTransactionAsync();
    Task CommitTransactionAsync();
    Task RollbackTransactionAsync();
}
