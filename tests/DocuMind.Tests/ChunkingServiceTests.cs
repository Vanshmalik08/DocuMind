using DocuMind.API.Services;

namespace DocuMind.Tests;

public class ChunkingServiceTests
{
    private readonly ChunkingService _chunker = new();

    // "w0001 w0002 ..." - every word is unique and the same length, so cuts and overlaps are easy to check.
    private static string Words(int count) =>
        string.Join(" ", Enumerable.Range(1, count).Select(i => $"w{i:D4}"));

    [Fact]
    public void BlankPagesProduceNoChunks()
    {
        var chunks = _chunker.Chunk(new[] { new PageText(1, "   \n\t "), new PageText(2, string.Empty) });

        Assert.Empty(chunks);
    }

    [Fact]
    public void ShortTextBecomesOneChunkWithItsPageNumber()
    {
        var chunk = Assert.Single(_chunker.Chunk(new[] { new PageText(3, "Hello   world\nagain") }));

        Assert.Equal(0, chunk.ChunkIndex);
        Assert.Equal(3, chunk.PageNumber);
        Assert.Equal("Hello world again", chunk.Content); // runs of whitespace are normalised
    }

    [Fact]
    public void LongTextIsSplitIntoOverlappingChunksThatCoverEverything()
    {
        const int size = 200;
        const int overlap = 50;
        var text = Words(300);

        var chunks = _chunker.Chunk(new[] { new PageText(null, text) }, size, overlap);

        Assert.True(chunks.Count > 3);
        Assert.All(chunks, c => Assert.True(c.Content.Length <= size));

        // Words are never cut in half: every token in every chunk is still a whole "w0001" style word.
        foreach (var chunk in chunks)
        {
            foreach (var word in chunk.Content.Split(' '))
            {
                Assert.Matches(@"^w\d{4}$", word);
            }
        }

        // Nothing is lost: every word of the original text appears in at least one chunk.
        foreach (var word in text.Split(' '))
        {
            Assert.Contains(chunks, c => c.Content.Contains(word));
        }

        // The overlap: each chunk starts with words that the previous chunk already ended with.
        for (var i = 0; i < chunks.Count - 1; i++)
        {
            var firstWordOfNext = chunks[i + 1].Content.Split(' ')[0];
            Assert.Contains(firstWordOfNext, chunks[i].Content);
        }
    }

    [Fact]
    public void PageNumbersAreKeptAndIndexesContinueAcrossPages()
    {
        var pages = new[] { new PageText(1, Words(100)), new PageText(2, Words(100)) };

        var chunks = _chunker.Chunk(pages, 200, 50);

        Assert.Contains(chunks, c => c.PageNumber == 1);
        Assert.Contains(chunks, c => c.PageNumber == 2);

        var firstChunkOfPageTwo = chunks.First(c => c.PageNumber == 2).ChunkIndex;
        Assert.All(chunks.Where(c => c.PageNumber == 1), c => Assert.True(c.ChunkIndex < firstChunkOfPageTwo));
        Assert.Equal(Enumerable.Range(0, chunks.Count), chunks.Select(c => c.ChunkIndex));
    }

    [Fact]
    public void FormatsWithoutPagesGiveChunksWithoutPageNumbers()
    {
        var chunks = _chunker.Chunk(new[] { new PageText(null, Words(100)) }, 200, 50);

        Assert.NotEmpty(chunks);
        Assert.All(chunks, c => Assert.Null(c.PageNumber));
    }

    [Fact]
    public void TextWithoutAnySpacesStillTerminatesAndRespectsTheSize()
    {
        var chunks = _chunker.Chunk(new[] { new PageText(1, new string('x', 2500)) }, 200, 50);

        Assert.True(chunks.Count >= 12);
        Assert.All(chunks, c => Assert.True(c.Content.Length <= 200));
    }

    [Theory]
    [InlineData(50, 10)]   // chunk size below the minimum
    [InlineData(200, 200)] // overlap must be smaller than the chunk size
    [InlineData(200, -1)]  // overlap cannot be negative
    public void InvalidSettingsAreRejected(int size, int overlap)
    {
        Assert.Throws<ArgumentOutOfRangeException>(
            () => _chunker.Chunk(new[] { new PageText(1, "some text") }, size, overlap));
    }
}
