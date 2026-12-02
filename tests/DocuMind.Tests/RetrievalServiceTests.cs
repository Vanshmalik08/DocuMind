using DocuMind.API.Services;

namespace DocuMind.Tests;

public class RetrievalServiceTests
{
    private readonly RetrievalService _retrieval = new();

    private static ChunkCandidate Chunk(int id, string text, int documentId = 1, int? page = null) =>
        new(id, documentId, $"doc{documentId}.pdf", page, text);

    [Fact]
    public void RanksTheMostRelevantChunkFirstAndSkipsUnrelatedOnes()
    {
        var candidates = new List<ChunkCandidate>
        {
            Chunk(1, "Employees receive 20 days of annual leave each year."),
            Chunk(2, "The office canteen serves lunch from noon."),
            Chunk(3, "Parking permits are issued by the security desk.")
        };

        var ranked = _retrieval.Rank("How many days of annual leave do I get?", candidates, 5);

        var best = Assert.Single(ranked); // the other two share no term with the question
        Assert.Equal(1, best.Chunk.ChunkId);
        Assert.True(best.Score > 0);
    }

    [Fact]
    public void ReturnsNothingWhenNoTermMatches()
    {
        var candidates = new List<ChunkCandidate> { Chunk(1, "Quarterly revenue grew by four percent.") };

        Assert.Empty(_retrieval.Rank("What is the dress code?", candidates, 5));
    }

    [Theory]
    [InlineData("")]
    [InlineData("what is the?")] // only stop words, nothing left to search for
    public void ReturnsNothingForQuestionsWithoutSearchTerms(string question)
    {
        var candidates = new List<ChunkCandidate> { Chunk(1, "anything at all") };

        Assert.Empty(_retrieval.Rank(question, candidates, 5));
    }

    [Fact]
    public void ReturnsNothingForNoCandidatesOrANonPositiveTopK()
    {
        Assert.Empty(_retrieval.Rank("leave", new List<ChunkCandidate>(), 5));
        Assert.Empty(_retrieval.Rank("leave", new List<ChunkCandidate> { Chunk(1, "leave policy") }, 0));
    }

    [Fact]
    public void RespectsTopK()
    {
        var candidates = Enumerable.Range(1, 6)
            .Select(i => Chunk(i, $"leave policy number {i}"))
            .ToList();

        var ranked = _retrieval.Rank("leave policy", candidates, 3);

        Assert.Equal(3, ranked.Count);
    }

    [Fact]
    public void MatchesPluralQuestionsToSingularText()
    {
        var candidates = new List<ChunkCandidate>
        {
            Chunk(1, "The company policy covers remote work."),
            Chunk(2, "Lunch is served daily.")
        };

        var ranked = _retrieval.Rank("Which policies cover remote work?", candidates, 5);

        Assert.Equal(1, ranked[0].Chunk.ChunkId);
    }

    [Fact]
    public void RareTermsOutweighCommonTerms()
    {
        // "company" is in every chunk, so it says little. "sabbatical" is in one chunk only.
        var candidates = new List<ChunkCandidate>
        {
            Chunk(1, "company company company company"),
            Chunk(2, "company news and company events"),
            Chunk(3, "A sabbatical is available after five years at the company."),
            Chunk(4, "company company parties")
        };

        var ranked = _retrieval.Rank("company sabbatical", candidates, 4);

        Assert.Equal(3, ranked[0].Chunk.ChunkId);
    }

    [Fact]
    public void TiesAreBrokenByDocumentThenChunkIdSoResultsAreStable()
    {
        var candidates = new List<ChunkCandidate>
        {
            Chunk(20, "identical text about leave", documentId: 2),
            Chunk(10, "identical text about leave", documentId: 1),
            Chunk(11, "identical text about leave", documentId: 1)
        };

        var ranked = _retrieval.Rank("leave", candidates, 3);

        Assert.Equal(new[] { 10, 11, 20 }, ranked.Select(r => r.Chunk.ChunkId).ToArray());
    }
}
