using LMS.Application.DTO.AI;

namespace LMS.Application.Repositories.Interfaces;

public interface ILmsAIDataRepository
{
    Task<LmsAssistantDatabaseContextDto> QueryRoleScopedLmsDataForAssistantAsync(
        int requestingUserId,
        string question);
}
