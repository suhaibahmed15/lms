
using System.Security.Cryptography;
using System.Text;
using LMS.Application.DTO.AIDocuments;
using LMS.Application.Repositories.Interfaces;
using LMS.Application.Services.Interfaces;
using LMS.Domain.Entities;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;

namespace LMS.Infrastructure.BusinessLogic;

public class AIDocumentService : IAIDocumentService
{
    private readonly IAIDocumentRepository _repository;
    private readonly IWebHostEnvironment _environment;
    private readonly IConfiguration _configuration;
    private readonly IAIDocumentProcessingService _processingService;

    private const long MaxFileSize = 10 * 1024 * 1024;

    private const string DocxContentType =
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    private static readonly Dictionary<string, string> AllowedTypes = new()
    {
        { ".pdf", "application/pdf" },
        { ".docx", DocxContentType },
        { ".txt", "text/plain" }
    };

    public AIDocumentService(
        IAIDocumentRepository repository,
        IWebHostEnvironment environment,
        IConfiguration configuration,
        IAIDocumentProcessingService processingService)
    {
        _repository = repository;
        _environment = environment;
        _configuration = configuration;
        _processingService = processingService;
    }

    public async Task<AIDocumentResponseDto> UploadAsync(
        int userId,
        CreateAIDocumentDto dto)
    {
        var user = await ValidateStaffAccessAsync(userId);

        if (dto == null || dto.File == null || dto.File.Length == 0)
            throw new ArgumentException("Please select a valid file.");

        if (dto.File.Length > MaxFileSize)
            throw new ArgumentException("File size cannot exceed 10 MB.");

        var title = dto.Title?.Trim();

        if (string.IsNullOrWhiteSpace(title))
            throw new ArgumentException("Document title is required.");

        var extension = Path.GetExtension(dto.File.FileName)
            .ToLowerInvariant();

        if (!AllowedTypes.TryGetValue(extension, out var expectedContentType))
            throw new ArgumentException(
                "Only PDF, DOCX and TXT files are allowed.");

        if (!string.Equals(
            dto.File.ContentType,
            expectedContentType,
            StringComparison.OrdinalIgnoreCase))
        {
            throw new ArgumentException(
                "File content type does not match its extension.");
        }

        var originalFileName = Path.GetFileName(dto.File.FileName);

        if (string.IsNullOrWhiteSpace(originalFileName) ||
            originalFileName.Length > 255)
        {
            throw new ArgumentException("Invalid file name.");
        }

        // Validate actual file content before storing it.
        await ValidateFileSignatureAsync(dto.File, extension);

        var configuredPath = _configuration["AI:DocumentStoragePath"];

        var storageRoot = string.IsNullOrWhiteSpace(configuredPath)
            ? Path.Combine(
                _environment.ContentRootPath,
                "App_Data",
                "AIKnowledgeDocuments")
            : Path.IsPathRooted(configuredPath)
                ? configuredPath
                : Path.Combine(_environment.ContentRootPath, configuredPath);

        storageRoot = Path.GetFullPath(storageRoot);

        Directory.CreateDirectory(storageRoot);

        var storedFileName = $"{Guid.NewGuid():N}{extension}";
        var fullFilePath = Path.Combine(storageRoot, storedFileName);

        var documentSaved = false;

        try
        {
            await using (var fileStream = new FileStream(
                fullFilePath,
                FileMode.CreateNew,
                FileAccess.Write,
                FileShare.None,
                81920,
                useAsync: true))
            {
                await dto.File.CopyToAsync(fileStream);
            }

            string sha256Hash;

            await using (var readStream = new FileStream(
                fullFilePath,
                FileMode.Open,
                FileAccess.Read,
                FileShare.Read,
                81920,
                useAsync: true))
            {
                var hashBytes = await SHA256.HashDataAsync(readStream);
                sha256Hash = Convert.ToHexString(hashBytes);
            }

            var document = new AIDocument
            {
                Title = title,
                OriginalFileName = originalFileName,
                StoredFileName = storedFileName,
                StorageKey = storedFileName,
                FileExtension = extension,
                ContentType = expectedContentType,
                FileSizeBytes = dto.File.Length,
                Sha256Hash = sha256Hash,
                Status = "PENDING",
                ErrorMessage = null,
                ChunkCount = 0,
                ProcessedAt = null,
                AccessScope = "STAFF",
                UploadedByUserId = user.Id
            };

            await _repository.AddAsync(document);
            await _repository.SaveChangesAsync();

            documentSaved = true;

            await _processingService.ProcessDocumentAsync(document.Id);

            return MapToResponse(document);
        }
        catch
        {
            if (!documentSaved && File.Exists(fullFilePath))
                File.Delete(fullFilePath);

            throw;
        }
    }

    private static async Task ValidateFileSignatureAsync(
        Microsoft.AspNetCore.Http.IFormFile file,
        string extension)
    {
        await using var stream = file.OpenReadStream();

        var header = new byte[8];
        var bytesRead = await stream.ReadAsync(header.AsMemory(0, 8));

        if (extension == ".pdf")
        {
            var signature = Encoding.ASCII.GetString(header, 0, 5);

            if (bytesRead < 5 || signature != "%PDF-")
                throw new InvalidDataException(
                    "The uploaded file is not a valid PDF signature.");
        }
        else if (extension == ".docx")
        {
            if (bytesRead < 4 ||
                header[0] != 0x50 ||
                header[1] != 0x4B ||
                header[2] != 0x03 ||
                header[3] != 0x04)
            {
                throw new InvalidDataException(
                    "The uploaded file is not a valid DOCX signature.");
            }
        }
        else if (extension == ".txt")
        {
            stream.Position = 0;

            using var reader = new StreamReader(
                stream,
                Encoding.UTF8,
                detectEncodingFromByteOrderMarks: true,
                bufferSize: 1024,
                leaveOpen: true);

            var buffer = new char[4096];
            var charsRead = await reader.ReadAsync(buffer.AsMemory());

            for (var i = 0; i < charsRead; i++)
            {
                if (char.IsControl(buffer[i]) &&
                    buffer[i] != '\r' &&
                    buffer[i] != '\n' &&
                    buffer[i] != '\t')
                {
                    throw new InvalidDataException(
                        "The uploaded TXT file contains invalid text data.");
                }
            }
        }
    }

    public async Task<List<AIDocumentResponseDto>> GetAllAsync(int userId)
    {
        await ValidateStaffAccessAsync(userId);

        var documents = await _repository.GetAllAsync();

        return documents.Select(MapToResponse).ToList();
    }

    private async Task<User> ValidateStaffAccessAsync(int userId)
    {
        var user = await _repository.GetUserWithRoleAsync(userId);

        if (user == null || user.Role == null)
            throw new UnauthorizedAccessException(
                "User not found or inactive.");

        var roleKey = user.Role.Key.ToUpperInvariant();

        if (roleKey != "ADMIN" && roleKey != "MANAGER")
        {
            throw new UnauthorizedAccessException(
                "Only Admin and Manager can manage AI knowledge documents.");
        }

        return user;
    }

    private static AIDocumentResponseDto MapToResponse(AIDocument document)
    {
        return new AIDocumentResponseDto
        {
            Id = document.Id,
            Title = document.Title,
            OriginalFileName = document.OriginalFileName,
            FileExtension = document.FileExtension,
            ContentType = document.ContentType,
            FileSizeBytes = document.FileSizeBytes,
            Status = document.Status,
            AccessScope = document.AccessScope,
            ChunkCount = document.ChunkCount,
            UploadedByUserId = document.UploadedByUserId,
            CreatedAt = document.CreatedAt,
            ProcessedAt = document.ProcessedAt,
            ErrorMessage = document.ErrorMessage
        };
    }
}
 