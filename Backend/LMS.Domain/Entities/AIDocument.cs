using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace LMS.Domain.Entities
{
    public class AIDocument : BaseEntity
    {

        // Display information
        public string Title { get; set; } = string.Empty;
        public string OriginalFileName { get; set; } = string.Empty;

        
        
        
        // Private storage information

        public string StoredFileName { get; set; } = string.Empty;

        public string StorageKey { get; set; } = string.Empty;



        // File information

        public string FileExtension { get; set; } = string.Empty;

        public string ContentType { get; set; } = string.Empty;

        public long FileSizeBytes { get; set; }

        public string Sha256Hash { get; set; } = string.Empty;

        
        
        // Processing information
        public string Status { get; set; } = string.Empty;

        public string? ErrorMessage { get; set; }

        public int ChunkCount { get; set; }

        public DateTime? ProcessedAt { get; set; }




        // Initial access policy:
        // STAFF = available to authorized LMS staff.
        // More granular role-based scopes can be added later.
        public string AccessScope { get; set; } = "STAFF";


        // Audit relationship
        public int UploadedByUserId { get; set; }

        public User UploadedByUser { get; set; } = null!; 
    }
}
