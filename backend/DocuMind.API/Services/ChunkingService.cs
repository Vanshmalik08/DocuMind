using System.Text.RegularExpressions;

namespace DocuMind.API.Services;

public record TextChunk(int ChunkIndex, int? PageNumber, string Content);

public interface IChunkingService
{
    IReadOnlyList<TextChunk> Chunk(IEnumerable<PageText> pages, int chunkSize = 1000, int overlap = 200);
}

/// <summary>
/// Splits page text into overlapping windows. Each chunk keeps the page it came from,
/// which is what lets the chat answer cite "document name, page N".
/// The overlap stops an answer from being cut in half at a chunk boundary.
/// </summary>
public class ChunkingService : IChunkingService
{
    private static readonly Regex Whitespace = new(@"\s+", RegexOptions.Compiled);

    public IReadOnlyList<TextChunk> Chunk(IEnumerable<PageText> pages, int chunkSize = 1000, int overlap = 200)
    {
        if (chunkSize < 100)
        {
            throw new ArgumentOutOfRangeException(nameof(chunkSize), "Chunk size must be at least 100 characters.");
        }

        if (overlap < 0 || overlap >= chunkSize)
        {
            throw new ArgumentOutOfRangeException(nameof(overlap), "Overlap must be zero or more and smaller than the chunk size.");
        }

        var chunks = new List<TextChunk>();
        var index = 0;

        foreach (var page in pages)
        {
            var text = Whitespace.Replace(page.Text ?? string.Empty, " ").Trim();
            if (text.Length == 0)
            {
                continue;
            }

            var start = 0;
            while (start < text.Length)
            {
                var end = Math.Min(start + chunkSize, text.Length);

                // Prefer to cut at a space in the second half of the window so we do not split words.
                if (end < text.Length)
                {
                    var breakAt = FindSpace(text, start + chunkSize / 2, end);
                    if (breakAt > start)
                    {
                        end = breakAt;
                    }
                }

                var piece = text.Substring(start, end - start).Trim();
                if (piece.Length > 0)
                {
                    chunks.Add(new TextChunk(index++, page.PageNumber, piece));
                }

                if (end >= text.Length)
                {
                    break;
                }

                var next = end - overlap;
                if (next <= start)
                {
                    next = end; // always move forward
                }

                // Start the next chunk at a word boundary instead of in the middle of a word.
                while (next < end && next > 0 && !char.IsWhiteSpace(text[next - 1]))
                {
                    next++;
                }

                start = next;
            }
        }

        return chunks;
    }

    private static int FindSpace(string text, int min, int end)
    {
        for (var i = end; i > min; i--)
        {
            if (i < text.Length && char.IsWhiteSpace(text[i]))
            {
                return i;
            }
        }

        return -1;
    }
}
