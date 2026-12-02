using LMS.Application.DTO.AI;
using LMS.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LMS.API.Controllers;

[Route("api/ai-prompts")]
[ApiController]
[Authorize]
public class AIPromptController : ControllerBase
{
    private readonly IAIPromptService _aiPromptService;

    public AIPromptController(IAIPromptService aiPromptService)
    {
        _aiPromptService = aiPromptService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var prompts = await _aiPromptService.GetAllAsync();
        return Ok(prompts);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var prompt = await _aiPromptService.GetByIdAsync(id);
        if (prompt == null)
            return NotFound(new { message = "AI prompt not found." });

        return Ok(prompt);
    }

    [HttpGet("key/{promptKey}")]
    public async Task<IActionResult> GetByKey(string promptKey)
    {
        var prompt = await _aiPromptService.GetActiveByKeyAsync(promptKey);
        if (prompt == null)
            return NotFound(new { message = "Active AI prompt not found." });

        return Ok(prompt);
    }

    [HttpPost]
    [Authorize(Policy = "Permission:MENU_MANAGE")]
    public async Task<IActionResult> Create(CreateAIPromptDto dto)
    {
        try
        {
            var prompt = await _aiPromptService.CreateAsync(dto);
            return CreatedAtAction(nameof(GetById), new { id = prompt.Id }, prompt);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = "Permission:MENU_MANAGE")]
    public async Task<IActionResult> Update(int id, UpdateAIPromptDto dto)
    {
        try
        {
            var prompt = await _aiPromptService.UpdateAsync(id, dto);
            if (prompt == null)
                return NotFound(new { message = "AI prompt not found." });

            return Ok(prompt);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = "Permission:MENU_MANAGE")]
    public async Task<IActionResult> Delete(int id)
    {
        var deleted = await _aiPromptService.DeleteAsync(id);
        if (!deleted)
            return NotFound(new { message = "AI prompt not found." });

        return Ok(new { message = "AI prompt deleted successfully." });
    }
}
