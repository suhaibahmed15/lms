using Microsoft.AspNetCore.Http;
using System.ComponentModel.DataAnnotations;

namespace LMS.Application.DTO.AIDocuments
{
    public class CreateAIDocumentDto
    {

        [Required]
        [StringLength(200, MinimumLength = 2)]
        public string Title { get; set; } = string.Empty;

        [Required]
        public IFormFile File { get; set; } = null!;
    }
}
