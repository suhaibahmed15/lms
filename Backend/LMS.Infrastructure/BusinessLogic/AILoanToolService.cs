

using System.Text.Json;
using LMS.Application.Services.Interfaces;

namespace LMS.Infrastructure.BusinessLogic;

public class AILoanToolService : IAILoanToolService
{
    private readonly ILoanApplicationService _loanApplicationService;
    private readonly ILoanService _loanService;

    public AILoanToolService(
        ILoanApplicationService loanApplicationService,
        ILoanService loanService)
    {
        _loanApplicationService = loanApplicationService;
        _loanService = loanService;
    }

    public async Task<string> ExecuteAsync(
        int userId,
        string toolName,
        string argumentsJson,
        CancellationToken cancellationToken = default)
    {
        if (userId <= 0)
            throw new UnauthorizedAccessException("Invalid user.");

        switch (toolName)
        {
            case "GetLoanApplications":
                {
                    var applications =
                        await _loanApplicationService.GetAllAsync(userId);

                    return JsonSerializer.Serialize(applications);
                }

            case "GetMyLoans":
                {
                    var loans = await _loanService.GetPagedAsync(
                        userId: userId,
                        pageNumber: 1,
                        pageSize: 20);

                    return JsonSerializer.Serialize(loans);
                }

            case "GetRepaymentSchedule":
                {
                    if (string.IsNullOrWhiteSpace(argumentsJson))
                        throw new ArgumentException("Loan ID is required.");

                    using var document = JsonDocument.Parse(argumentsJson);

                    if (!document.RootElement.TryGetProperty(
                            "loanId", out var loanIdElement) ||
                        !loanIdElement.TryGetInt32(out var loanId) ||
                        loanId <= 0)
                    {
                        throw new ArgumentException("A valid loan ID is required.");
                    }

                    // AI uses the read-only schedule retrieval method.
                    var schedule =
                        await _loanService.GetExistingRepaymentScheduleAsync(
                            userId,
                            loanId);

                    return JsonSerializer.Serialize(schedule);
                }

            default:
                throw new ArgumentException(
                    $"Unknown AI tool: {toolName}");
        }
    }
}
