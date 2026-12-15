
using System.Text;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using LMS.Application.Services.Interfaces;
using UglyToad.PdfPig;

namespace LMS.Infrastructure.BusinessLogic;

public class AIDocumentTextExtractor : IAIDocumentTextExtractor
{
    private const int MaxExtractedCharacters = 2_000_000;

    public async Task<string> ExtractTextAsync(
        Stream stream,
        string extension,
        CancellationToken cancellationToken = default)
    {
        if (stream == null || !stream.CanRead)
            throw new ArgumentException("Invalid document stream.");

        if (string.IsNullOrWhiteSpace(extension))
            throw new ArgumentException("Document extension is required.");

        extension = extension.Trim().ToLowerInvariant();

        cancellationToken.ThrowIfCancellationRequested();

        string extractedText;

        try
        {
            extractedText = extension switch
            {
                ".pdf" => ExtractPdfText(stream, cancellationToken),
                ".docx" => ExtractDocxText(stream, cancellationToken),
                ".txt" => await ExtractTxtTextAsync(
                    stream, cancellationToken),

                _ => throw new ArgumentException(
                    "Only PDF, DOCX and TXT documents are supported.")
            };
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (InvalidDataException)
        {
            throw;
        }
        catch (ArgumentException)
        {
            throw;
        }
        catch (Exception ex)
        {
            throw new InvalidDataException(
                "The document is corrupted or could not be read.",
                ex);
        }

        cancellationToken.ThrowIfCancellationRequested();

        extractedText = extractedText.Trim();

        if (string.IsNullOrWhiteSpace(extractedText))
        {
            throw new InvalidDataException(
                "No readable text was found in the document.");
        }

        if (extractedText.Length > MaxExtractedCharacters)
        {
            throw new InvalidDataException(
                "Extracted document text exceeds the allowed limit.");
        }

        return extractedText;
    }

    private static string ExtractPdfText(
        Stream stream,
        CancellationToken cancellationToken)
    {
        using var document = PdfDocument.Open(stream);

        var builder = new StringBuilder();

        foreach (var page in document.GetPages())
        {
            cancellationToken.ThrowIfCancellationRequested();

            builder.AppendLine(page.Text);

            if (builder.Length > MaxExtractedCharacters)
            {
                throw new InvalidDataException(
                    "Extracted document text exceeds the allowed limit.");
            }
        }

        return builder.ToString();
    }

    private static string ExtractDocxText(
        Stream stream,
        CancellationToken cancellationToken)
    {
        using var document = WordprocessingDocument.Open(stream, false);

        var body = document.MainDocumentPart?.Document?.Body;

        if (body == null)
            return string.Empty;

        var builder = new StringBuilder();

        foreach (var paragraph in body.Descendants<Paragraph>())
        {
            cancellationToken.ThrowIfCancellationRequested();

            builder.AppendLine(paragraph.InnerText);

            if (builder.Length > MaxExtractedCharacters)
            {
                throw new InvalidDataException(
                    "Extracted document text exceeds the allowed limit.");
            }
        }

        return builder.ToString();
    }

    private static async Task<string> ExtractTxtTextAsync(
        Stream stream,
        CancellationToken cancellationToken)
    {
        using var reader = new StreamReader(
            stream,
            Encoding.UTF8,
            detectEncodingFromByteOrderMarks: true,
            bufferSize: 4096,
            leaveOpen: true);

        var builder = new StringBuilder();
        var buffer = new char[8192];

        int charactersRead;

        while ((charactersRead = await reader.ReadAsync(
            buffer.AsMemory(),
            cancellationToken)) > 0)
        {
            cancellationToken.ThrowIfCancellationRequested();

            builder.Append(buffer, 0, charactersRead);

            if (builder.Length > MaxExtractedCharacters)
            {
                throw new InvalidDataException(
                    "Extracted document text exceeds the allowed limit.");
            }
        }

        return builder.ToString();
    }
}
