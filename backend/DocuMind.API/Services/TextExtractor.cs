using System.Text;
using DocuMind.API.Helpers;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using UglyToad.PdfPig;

namespace DocuMind.API.Services;

/// <summary>Text of one page. PageNumber is null for formats that have no reliable pages.</summary>
public record PageText(int? PageNumber, string Text);

public interface ITextExtractor
{
    IReadOnlyList<PageText> Extract(string extension, byte[] content);
}

public class TextExtractor : ITextExtractor
{
    public IReadOnlyList<PageText> Extract(string extension, byte[] content)
    {
        return extension.ToLowerInvariant() switch
        {
            ".pdf" => ExtractPdf(content),
            ".docx" => ExtractDocx(content),
            ".txt" => ExtractTxt(content),
            _ => throw new AppException(400, "Only PDF, DOCX and TXT files are supported.")
        };
    }

    private static List<PageText> ExtractPdf(byte[] content)
    {
        var pages = new List<PageText>();
        using var pdf = PdfDocument.Open(content);
        foreach (var page in pdf.GetPages())
        {
            pages.Add(new PageText(page.Number, page.Text));
        }

        return pages;
    }

    private static List<PageText> ExtractDocx(byte[] content)
    {
        using var stream = new MemoryStream(content);
        using var word = WordprocessingDocument.Open(stream, false);

        var body = word.MainDocumentPart?.Document?.Body;
        if (body is null)
        {
            return new List<PageText>();
        }

        var text = new StringBuilder();
        foreach (var paragraph in body.Descendants<Paragraph>())
        {
            text.AppendLine(paragraph.InnerText);
        }

        // DOCX stores no page numbers (pages are decided at render time), so we report none.
        return new List<PageText> { new PageText(null, text.ToString()) };
    }

    private static List<PageText> ExtractTxt(byte[] content)
    {
        return new List<PageText> { new PageText(null, Encoding.UTF8.GetString(content)) };
    }
}
