using LMS.Application.DTO.LatePayment;

namespace LMS.Application.Services.Interfaces;

public interface ILatePaymentPolicyService
{
    Task<List<LatePaymentPolicyResponseDto>> GetAllAsync(int userId);
    Task<LatePaymentPolicyResponseDto> GetByIdAsync(int userId, int id);
    Task<LatePaymentPolicyResponseDto> CreateAsync(int userId, CreateLatePaymentPolicyDto dto);
    Task<LatePaymentPolicyResponseDto> UpdateAsync(int userId, int id, UpdateLatePaymentPolicyDto dto);
}
