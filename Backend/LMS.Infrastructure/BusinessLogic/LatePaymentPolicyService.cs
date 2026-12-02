using LMS.Application.DTO.LatePayment;
using LMS.Application.Repositories.Interfaces;
using LMS.Application.Services.Interfaces;
using LMS.Domain.Entities;

namespace LMS.Infrastructure.BusinessLogic;

public class LatePaymentPolicyService : ILatePaymentPolicyService
{
    private readonly ILatePaymentRepository _repository;
    private readonly IAuditLogService _auditLogService;

    public LatePaymentPolicyService(
        ILatePaymentRepository repository,
        IAuditLogService auditLogService)
    {
        _repository = repository;
        _auditLogService = auditLogService;
    }

    public async Task<List<LatePaymentPolicyResponseDto>> GetAllAsync(int userId)
    {
        var user = await _repository.GetUserWithRoleAsync(userId)
            ?? throw new UnauthorizedAccessException("User not found or inactive.");

        var policies = await _repository.GetAllPoliciesAsync();
        return policies.Select(MapToDto).ToList();
    }

    public async Task<LatePaymentPolicyResponseDto> GetByIdAsync(int userId, int id)
    {
        var user = await _repository.GetUserWithRoleAsync(userId)
            ?? throw new UnauthorizedAccessException("User not found or inactive.");

        var policy = await _repository.GetPolicyByIdAsync(id)
            ?? throw new KeyNotFoundException("Late payment policy not found.");

        return MapToDto(policy);
    }

    public async Task<LatePaymentPolicyResponseDto> CreateAsync(int userId, CreateLatePaymentPolicyDto dto)
    {
        var user = await _repository.GetUserWithRoleAsync(userId)
            ?? throw new UnauthorizedAccessException("User not found or inactive.");

        var roleKey = user.Role.Key.ToUpperInvariant();
        if (roleKey != "ADMIN" && roleKey != "MANAGER")
            throw new UnauthorizedAccessException("Only Administrators and Managers can manage late payment policies.");

        ValidatePolicyDto(dto);

        if (dto.IsActive)
        {
            var overlapping = await _repository.GetActiveOverlappingPoliciesAsync(
                dto.EffectiveFrom, dto.EffectiveTo);

            if (overlapping.Count > 0)
            {
                var names = string.Join(", ", overlapping.Select(p => $"'{p.PolicyName}'"));
                throw new InvalidOperationException(
                    $"Active policy effective dates overlap with existing active policy: {names}. Please set an EffectiveTo date or deactivate the conflicting policy first.");
            }
        }

        var policy = new LatePaymentPolicy
        {
            PolicyName = dto.PolicyName.Trim(),
            GracePeriodDays = dto.GracePeriodDays,
            InitialPenaltyPercentage = decimal.Round(dto.InitialPenaltyPercentage, 2, MidpointRounding.AwayFromZero),
            MonthlyPenaltyPercentage = decimal.Round(dto.MonthlyPenaltyPercentage, 2, MidpointRounding.AwayFromZero),
            InitialPenaltyFrequency = dto.InitialPenaltyFrequency.Trim(),
            MonthlyPenaltyFrequency = dto.MonthlyPenaltyFrequency.Trim(),
            IsCompounding = false, // Enforced per financial policy: never compound penalties
            IsActive = dto.IsActive,
            EffectiveFrom = dto.EffectiveFrom.Date,
            EffectiveTo = dto.EffectiveTo?.Date,
            CreatedAt = DateTime.UtcNow,
            CreatedBy = userId,
            IsDeleted = false
        };

        await _repository.AddPolicyAsync(policy);
        await _repository.SaveChangesAsync();

        await _auditLogService.LogAsync(
            userId,
            "POLICY_CREATE",
            "LatePaymentPolicy",
            policy.Id,
            $"Created policy '{policy.PolicyName}': Grace={policy.GracePeriodDays}d, Initial={policy.InitialPenaltyPercentage}%, Monthly={policy.MonthlyPenaltyPercentage}%, Active={policy.IsActive}, EffectiveFrom={policy.EffectiveFrom:yyyy-MM-dd}.");

        return MapToDto(policy);
    }

    public async Task<LatePaymentPolicyResponseDto> UpdateAsync(int userId, int id, UpdateLatePaymentPolicyDto dto)
    {
        var user = await _repository.GetUserWithRoleAsync(userId)
            ?? throw new UnauthorizedAccessException("User not found or inactive.");

        var roleKey = user.Role.Key.ToUpperInvariant();
        if (roleKey != "ADMIN" && roleKey != "MANAGER")
            throw new UnauthorizedAccessException("Only Administrators and Managers can modify late payment policies.");

        ValidatePolicyDto(dto);

        var policy = await _repository.GetPolicyByIdAsync(id)
            ?? throw new KeyNotFoundException("Late payment policy not found.");

        if (dto.IsActive)
        {
            var overlapping = await _repository.GetActiveOverlappingPoliciesAsync(
                dto.EffectiveFrom, dto.EffectiveTo, excludeId: id);

            if (overlapping.Count > 0)
            {
                var names = string.Join(", ", overlapping.Select(p => $"'{p.PolicyName}'"));
                throw new InvalidOperationException(
                    $"Active policy effective dates overlap with existing active policy: {names}. Please adjust dates or deactivate the conflicting policy first.");
            }
        }

        var oldSnapshot =
            $"Name='{policy.PolicyName}', Grace={policy.GracePeriodDays}d, Initial={policy.InitialPenaltyPercentage}%, Monthly={policy.MonthlyPenaltyPercentage}%, Active={policy.IsActive}, EffectiveFrom={policy.EffectiveFrom:yyyy-MM-dd}, EffectiveTo={policy.EffectiveTo?.ToString("yyyy-MM-dd") ?? "Open"}";

        policy.PolicyName = dto.PolicyName.Trim();
        policy.GracePeriodDays = dto.GracePeriodDays;
        policy.InitialPenaltyPercentage = decimal.Round(dto.InitialPenaltyPercentage, 2, MidpointRounding.AwayFromZero);
        policy.MonthlyPenaltyPercentage = decimal.Round(dto.MonthlyPenaltyPercentage, 2, MidpointRounding.AwayFromZero);
        policy.InitialPenaltyFrequency = dto.InitialPenaltyFrequency.Trim();
        policy.MonthlyPenaltyFrequency = dto.MonthlyPenaltyFrequency.Trim();
        policy.IsCompounding = false;
        policy.IsActive = dto.IsActive;
        policy.EffectiveFrom = dto.EffectiveFrom.Date;
        policy.EffectiveTo = dto.EffectiveTo?.Date;
        policy.UpdatedAt = DateTime.UtcNow;
        policy.UpdatedBy = userId;

        await _repository.SaveChangesAsync();

        var newSnapshot =
            $"Name='{policy.PolicyName}', Grace={policy.GracePeriodDays}d, Initial={policy.InitialPenaltyPercentage}%, Monthly={policy.MonthlyPenaltyPercentage}%, Active={policy.IsActive}, EffectiveFrom={policy.EffectiveFrom:yyyy-MM-dd}, EffectiveTo={policy.EffectiveTo?.ToString("yyyy-MM-dd") ?? "Open"}";

        await _auditLogService.LogAsync(
            userId,
            "POLICY_UPDATE",
            "LatePaymentPolicy",
            policy.Id,
            $"Updated policy #{policy.Id}. Old: [{oldSnapshot}] | New: [{newSnapshot}]");

        return MapToDto(policy);
    }

    private static void ValidatePolicyDto(CreateLatePaymentPolicyDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.PolicyName))
            throw new ArgumentException("Policy name is required.");

        if (dto.GracePeriodDays < 0 || dto.GracePeriodDays > 90)
            throw new ArgumentException("Grace period days must be between 0 and 90.");

        if (dto.InitialPenaltyPercentage < 0 || dto.InitialPenaltyPercentage > 100)
            throw new ArgumentException("Initial penalty percentage must be between 0 and 100.");

        if (dto.MonthlyPenaltyPercentage < 0 || dto.MonthlyPenaltyPercentage > 100)
            throw new ArgumentException("Monthly penalty percentage must be between 0 and 100.");

        if (dto.EffectiveTo.HasValue && dto.EffectiveTo.Value.Date < dto.EffectiveFrom.Date)
            throw new ArgumentException("Effective To date cannot be earlier than Effective From date.");
    }

    private static LatePaymentPolicyResponseDto MapToDto(LatePaymentPolicy p) => new()
    {
        Id = p.Id,
        PolicyName = p.PolicyName,
        GracePeriodDays = p.GracePeriodDays,
        InitialPenaltyPercentage = p.InitialPenaltyPercentage,
        MonthlyPenaltyPercentage = p.MonthlyPenaltyPercentage,
        InitialPenaltyFrequency = p.InitialPenaltyFrequency,
        MonthlyPenaltyFrequency = p.MonthlyPenaltyFrequency,
        IsCompounding = p.IsCompounding,
        IsActive = p.IsActive,
        EffectiveFrom = p.EffectiveFrom,
        EffectiveTo = p.EffectiveTo,
        CreatedAt = p.CreatedAt,
        UpdatedAt = p.UpdatedAt
    };
}
