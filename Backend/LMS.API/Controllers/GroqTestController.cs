
using LMS.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LMS.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class GroqTestController : ControllerBase
{
    private readonly IGroqChatService _groqChatService;

    public GroqTestController(IGroqChatService groqChatService)
    {
        _groqChatService = groqChatService;
    }

    [HttpGet("chat")]
    public async Task<IActionResult> TestChat(
        CancellationToken cancellationToken)
    {
        var answer = await _groqChatService.GenerateResponseAsync(
            "You are a helpful Loan Management System assistant. " +
            "Answer briefly and professionally.",
            "Explain what a loan repayment is in two sentences.",
            cancellationToken);

        return Ok(new
        {
            success = true,
            message = "Groq API connected successfully.",
            answer
        });
    }
}
