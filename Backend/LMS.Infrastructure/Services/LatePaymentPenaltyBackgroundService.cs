using LMS.Application.Services.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace LMS.Infrastructure.Services;

/// <summary>
/// Daily scheduled background worker that evaluates overdue loan installments
/// and applies configurable grace period, initial, and monthly late-payment penalties.
/// </summary>
public class LatePaymentPenaltyBackgroundService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<LatePaymentPenaltyBackgroundService> _logger;

    public LatePaymentPenaltyBackgroundService(
        IServiceScopeFactory scopeFactory,
        IConfiguration configuration,
        ILogger<LatePaymentPenaltyBackgroundService> logger)
    {
        _scopeFactory = scopeFactory;
        _configuration = configuration;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var enabled = _configuration.GetValue("LatePaymentProcessing:Enabled", true);
        if (!enabled)
        {
            _logger.LogInformation("Automated late payment penalty processing is disabled by configuration.");
            return;
        }

        var runOnStartup = _configuration.GetValue("LatePaymentProcessing:RunOnStartup", true);
        if (runOnStartup)
        {
            // Brief startup delay so migrations and SeedData finish before first sweep
            await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);
            await RunProcessingSafelyAsync(stoppingToken);
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            var delay = CalculateDelayUntilNextRun(DateTime.UtcNow);
            _logger.LogInformation("Next automated late-payment penalty sweep scheduled in {Delay}.", delay);

            try
            {
                await Task.Delay(delay, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }

            await RunProcessingSafelyAsync(stoppingToken);
        }
    }

    private TimeSpan CalculateDelayUntilNextRun(DateTime utcNow)
    {
        var runHour = Math.Clamp(_configuration.GetValue("LatePaymentProcessing:DailyRunHourUtc", 0), 0, 23);
        var runMinute = Math.Clamp(_configuration.GetValue("LatePaymentProcessing:DailyRunMinuteUtc", 5), 0, 59);

        var nextRun = utcNow.Date.AddHours(runHour).AddMinutes(runMinute);
        if (nextRun <= utcNow)
        {
            nextRun = nextRun.AddDays(1);
        }

        return nextRun - utcNow;
    }

    private async Task RunProcessingSafelyAsync(CancellationToken stoppingToken)
    {
        if (stoppingToken.IsCancellationRequested) return;

        try
        {
            using var scope = _scopeFactory.CreateScope();
            var penaltyService = scope.ServiceProvider.GetRequiredService<ILoanPenaltyService>();
            var result = await penaltyService.ProcessAutomatedPenaltiesAsync(DateTime.UtcNow.Date);

            _logger.LogInformation(
                "Automated late-payment penalty sweep completed for {Date:yyyy-MM-dd}: Evaluated={Evaluated}, Due={Due}, Overdue={Overdue}, Initial={Initial}, Monthly={Monthly}, Total={Total:0.00}",
                result.ProcessedDate,
                result.InstallmentsEvaluated,
                result.MarkedDueCount,
                result.MarkedOverdueCount,
                result.InitialPenaltiesCreated,
                result.MonthlyPenaltiesCreated,
                result.TotalPenaltyAmountCreated);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during scheduled late-payment penalty processing.");
        }
    }
}
