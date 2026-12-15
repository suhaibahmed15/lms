
namespace LMS.Application.Services.Interfaces;

public interface IAILoanToolService
{
    Task<string> ExecuteAsync(
        int userId,
        string toolName,
        string argumentsJson,
        CancellationToken cancellationToken = default);
}
