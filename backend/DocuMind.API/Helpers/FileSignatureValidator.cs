namespace DocuMind.API.Helpers;

/// <summary>
/// Checks the first bytes of an upload against what its extension claims.
/// The browser-supplied MIME type and the file name can both be faked, so we look at the content.
/// </summary>
public static class FileSignatureValidator
{
    public static bool IsValid(string extension, ReadOnlySpan<byte> content)
    {
        if (content.IsEmpty)
        {
            return false;
        }

        return extension switch
        {
            ".pdf" => content.StartsWith("%PDF-"u8),
            // A DOCX file is a ZIP archive, which starts with "PK\x03\x04".
            ".docx" => content.StartsWith("PK\u0003\u0004"u8),
            ".txt" => IsLikelyText(content),
            _ => false
        };
    }

    private static bool IsLikelyText(ReadOnlySpan<byte> content)
    {
        // Plain UTF-8 text never contains NUL bytes; binary files and UTF-16 almost always do.
        var sample = content.Length > 8192 ? content[..8192] : content;
        return !sample.Contains((byte)0);
    }
}
