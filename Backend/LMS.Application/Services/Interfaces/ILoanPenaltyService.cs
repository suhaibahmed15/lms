using LMS.Application.DTO.LatePayment;

namespace LMS.Application.Services.Interfaces;

public interface ILoanPenaltyService
{
    Task<PenaltyProcessingResultDto> ProcessAutomatedPenaltiesAsync(DateTime? asOfDate = null, int? triggeredByUserId = null);
    Task<List<PenaltyTransactionResponseDto>> GetAllPenaltiesAsync(int userId, int? loanId = null, int? scheduleId = null, string? penaltyType = null, string? status = null, string? search = null);
    Task<List<PenaltyTransactionResponseDto>> GetByLoanIdAsync(int userId, int loanId);
    Task<InstallmentBreakdownDto> GetByInstallmentIdAsync(int userId, int scheduleId);
    Task<List<OverdueInstallmentResponseDto>> GetOverdueInstallmentsAsync(int userId, int? loanId = null, string? search = null);
    Task<PenaltySummaryDto> GetSummaryAsync(int userId, int? loanId = null);
    Task<PenaltyTransactionResponseDto> WaivePenaltyAsync(int userId, int penaltyId, WaivePenaltyDto dto);
}
