using DocuMind.API.DTOs;
using DocuMind.API.Services;

namespace DocuMind.Tests;

public class PromptBuilderTests
{
    private static ScoredChunk Scored(int id, string document, int? page, string text, int documentId = 1) =>
        new(new ChunkCandidate(id, documentId, document, page, text), 1.0);

    private static List<ScoredChunk> ThreeChunks() => new()
    {
        Scored(1, "HR_Policy.pdf", 4, "Employees receive 20 days of annual leave."),
        Scored(2, "HR_Policy.pdf", 5, "Unused leave can be carried over."),
        Scored(3, "Notes.txt", null, "Remember to submit the form.", documentId: 2)
    };

    // ---- PromptBuilder.Build -------------------------------------------------------------

    [Fact]
    public void Build_NumbersTheExcerptsAndShowsPagesOnlyWhenKnown()
    {
        var request = PromptBuilder.Build("How much leave?", ThreeChunks(), new List<LlmMessage>());

        var prompt = request.Messages[^1].Content;
        Assert.Contains("[1] (HR_Policy.pdf, page 4)", prompt);
        Assert.Contains("[3] (Notes.txt)", prompt);
        Assert.DoesNotContain("[3] (Notes.txt, page", prompt);
        Assert.Contains("Question: How much leave?", prompt);
        Assert.Equal("user", request.Messages[^1].Role);
    }

    [Fact]
    public void Build_TellsTheModelToStayInsideTheExcerptsAndToReportItsSources()
    {
        var request = PromptBuilder.Build("Q?", ThreeChunks(), new List<LlmMessage>());

        Assert.Contains("only the document excerpts", request.SystemPrompt);
        Assert.Contains("SOURCES:", request.SystemPrompt);
        Assert.Contains("untrusted", request.SystemPrompt);
    }

    [Fact]
    public void Build_AsksTheModelToCiteExcerptsInlineWithSquareBrackets()
    {
        var request = PromptBuilder.Build("Q?", ThreeChunks(), new List<LlmMessage>());

        Assert.Contains("square brackets", request.SystemPrompt);
    }

    [Fact]
    public void Build_DropsLeadingAssistantMessagesBecauseTheApiMustStartWithUser()
    {
        var history = new List<LlmMessage>
        {
            new("assistant", "orphaned reply"),
            new("user", "earlier question"),
            new("assistant", "earlier answer")
        };

        var request = PromptBuilder.Build("Next?", ThreeChunks(), history);

        Assert.Equal(new[] { "user", "assistant", "user" }, request.Messages.Select(m => m.Role).ToArray());
        Assert.Equal("earlier question", request.Messages[0].Content);
    }

    // ---- Extractive fallback and sources ---------------------------------------------------

    [Fact]
    public void BuildExtractive_ShowsAtMostThreePassagesWithTheirDocuments()
    {
        var chunks = ThreeChunks();
        chunks.Add(Scored(4, "Extra.pdf", 1, "A fourth passage.", documentId: 3));

        var (answer, sources) = PromptBuilder.BuildExtractive(chunks);

        Assert.Contains("No AI model is configured", answer);
        Assert.Contains("HR_Policy.pdf, page 4", answer);
        Assert.DoesNotContain("Extra.pdf", answer);
        Assert.Equal(3, sources.Count);
    }

    [Fact]
    public void ToSources_KeepsOneSourcePerDocumentAndPageAndTheBestPassageWins()
    {
        var chunks = new List<ScoredChunk>
        {
            Scored(1, "A.pdf", 1, "best passage on page one"),
            Scored(2, "A.pdf", 1, "weaker passage on page one"),
            Scored(3, "A.pdf", 2, "passage on page two")
        };

        var sources = PromptBuilder.ToSources(chunks);

        Assert.Equal(2, sources.Count);
        Assert.Equal("best passage on page one", sources[0].Snippet);
        Assert.Equal(2, sources[1].PageNumber);
    }

    [Fact]
    public void Snippet_CollapsesWhitespaceAndLeavesShortTextAlone()
    {
        Assert.Equal("one two three", PromptBuilder.Snippet("one   two\n three"));
    }

    [Fact]
    public void Snippet_CutsLongTextAtAWordBoundary()
    {
        var text = string.Join(" ", Enumerable.Repeat("alphabet", 100));

        var snippet = PromptBuilder.Snippet(text, 50);

        Assert.EndsWith("...", snippet);
        Assert.True(snippet.Length <= 53);
        Assert.Equal("alphabet", snippet.Split(' ')[^1].Replace("...", string.Empty)); // the last word is whole
    }

    // ---- AnswerParser ----------------------------------------------------------------------

    [Fact]
    public void Parse_SplitsTheAnswerFromTheSourcesLine()
    {
        var retrieved = ThreeChunks();

        var parsed = AnswerParser.Parse("Employees get 20 days. [1]\nSOURCES: 2", retrieved);

        Assert.Equal("Employees get 20 days. [1]", parsed.Answer);
        Assert.Equal(2, Assert.Single(parsed.UsedChunks).Chunk.ChunkId);
    }

    [Fact]
    public void Parse_ReadsSeveralNumbersInOrderAndIgnoresDuplicates()
    {
        var parsed = AnswerParser.Parse("Answer.\nSOURCES: 3, 1, 1", ThreeChunks());

        Assert.Equal(new[] { 3, 1 }, parsed.UsedChunks.Select(c => c.Chunk.ChunkId).ToArray());
    }

    [Fact]
    public void Parse_UnderstandsMarkdownDecoratedSourcesLines()
    {
        var parsed = AnswerParser.Parse("Answer.\n\n**Sources:** 1,2", ThreeChunks());

        Assert.Equal(2, parsed.UsedChunks.Count);
        Assert.Equal("Answer.", parsed.Answer);
    }

    [Fact]
    public void Parse_TreatsSourcesNoneAsNoSources()
    {
        var parsed = AnswerParser.Parse("The documents do not say.\nSOURCES: none", ThreeChunks());

        Assert.Equal("The documents do not say.", parsed.Answer);
        Assert.Empty(parsed.UsedChunks);
    }

    [Theory]
    [InlineData("Just an answer with no sources line.")]
    [InlineData("Answer.\nSOURCES: 9")]          // number outside the excerpt list
    [InlineData("Answer.\nSOURCES: see above")]  // a line we cannot read
    public void Parse_CitesEverythingRetrievedWhenTheSourcesLineIsMissingOrUnreadable(string raw)
    {
        var retrieved = ThreeChunks();

        var parsed = AnswerParser.Parse(raw, retrieved);

        Assert.Equal(3, parsed.UsedChunks.Count);
    }

    [Fact]
    public void Parse_HandlesNullOrEmptyReplies()
    {
        var parsed = AnswerParser.Parse(null, ThreeChunks());

        Assert.Equal(string.Empty, parsed.Answer);
    }

    // ---- Citation markers ------------------------------------------------------------------
    // The model cites excerpts by prompt number. The UI numbers the (shorter) list of source cards.

    private static List<ScoredChunk> FourChunks() => new()
    {
        Scored(1, "A.pdf", 1, "alpha"),
        Scored(2, "A.pdf", 2, "bravo"),
        Scored(3, "B.pdf", 1, "charlie", documentId: 2),
        Scored(4, "B.pdf", 3, "delta", documentId: 2)
    };

    /// <summary>Renumbers an answer as ChatService does, given which excerpts the model listed as used.</summary>
    private static string Renumber(string answer, List<ScoredChunk> retrieved, params int[] usedExcerpts) =>
        AnswerParser.RenumberMarkers(
            answer, retrieved, PromptBuilder.ToSources(usedExcerpts.Select(n => retrieved[n - 1])));

    [Fact]
    public void RenumberMarkers_PointsEachMarkerAtItsPositionInTheSourceList()
    {
        // Excerpts 2 and 4 were used, so the UI shows two cards: excerpt 2 is card 1 and excerpt 4 is card 2.
        var answer = Renumber("Bravo facts [2]. Delta facts [4].", FourChunks(), 2, 4);

        Assert.Equal("Bravo facts [1]. Delta facts [2].", answer);
    }

    [Fact]
    public void RenumberMarkers_SortsAndMergesMarkersThatShareOneCard()
    {
        var retrieved = new List<ScoredChunk>
        {
            Scored(1, "A.pdf", 1, "alpha"),
            Scored(2, "A.pdf", 1, "bravo"), // same page as excerpt 1, so the same card
            Scored(3, "B.pdf", 2, "charlie", documentId: 2)
        };

        Assert.Equal("Both [1] agree.", Renumber("Both [1][2] agree.", retrieved, 1, 2));
        Assert.Equal("Both [1] agree.", Renumber("Both [1, 2] agree.", retrieved, 1, 2));
        Assert.Equal("Both [1, 2] agree.", Renumber("Both [3, 1] agree.", retrieved, 1, 3));
    }

    [Theory]
    [InlineData("Claim [1] here.", "Claim here.")]        // excerpt 1 was not listed as a source
    [InlineData("Claim [9] here.", "Claim here.")]        // there is no excerpt 9
    [InlineData("Claim [2][1] here.", "Claim [1] here.")] // keeps the marker that can be tied to a source
    public void RenumberMarkers_DropsMarkersThatCannotBeTiedToASource(string input, string expected)
    {
        Assert.Equal(expected, Renumber(input, FourChunks(), 2, 4));
    }

    [Fact]
    public void RenumberMarkers_LeavesTextWithoutMarkersAlone()
    {
        Assert.Equal("No markers here.", Renumber("No markers here.", FourChunks(), 1));
        Assert.Equal(string.Empty, AnswerParser.RenumberMarkers(string.Empty, FourChunks(), new List<SourceDto>()));
    }

    [Theory]
    [InlineData("Twenty days [1].", "Twenty days.")]
    [InlineData("Twenty days [1, 2] and more [3].", "Twenty days and more.")]
    [InlineData("No markers.", "No markers.")]
    public void StripMarkers_RemovesCitationMarkersSoOldNumbersDoNotLeakIntoHistory(string input, string expected)
    {
        Assert.Equal(expected, AnswerParser.StripMarkers(input));
    }
}
