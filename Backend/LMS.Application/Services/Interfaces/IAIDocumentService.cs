
using LMS.Application.DTO.AIDocuments;

namespace LMS.Application.Services.Interfaces;

public interface IAIDocumentService
{
    Task<AIDocumentResponseDto> UploadAsync(
        int userId,
        CreateAIDocumentDto dto);

    Task<List<AIDocumentResponseDto>> GetAllAsync(int userId);
}
