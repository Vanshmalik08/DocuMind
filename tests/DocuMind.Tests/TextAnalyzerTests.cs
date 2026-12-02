using DocuMind.API.Services;

namespace DocuMind.Tests;

public class TextAnalyzerTests
{
    [Fact]
    public void Tokenize_LowercasesAndDropsStopWords()
    {
        var tokens = TextAnalyzer.Tokenize("What is the Annual Leave allowance?");

        Assert.Equal(new[] { "annual", "leave", "allowance" }, tokens.ToArray());
    }

    [Fact]
    public void Tokenize_StemsSimplePlurals()
    {
        var tokens = TextAnalyzer.Tokenize("policies leaves");

        Assert.Equal(new[] { "policy", "leave" }, tokens.ToArray());
    }

    [Fact]
    public void Tokenize_KeepsSingleDigitsButDropsSingleLetters()
    {
        var tokens = TextAnalyzer.Tokenize("b 5 days x");

        Assert.Equal(new[] { "5", "day" }, tokens.ToArray());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("the of and")]
    public void Tokenize_ReturnsNothingForBlankOrStopWordOnlyText(string? text)
    {
        Assert.Empty(TextAnalyzer.Tokenize(text));
    }

    [Fact]
    public void Tokenize_WorksWithNonLatinLetters()
    {
        var tokens = TextAnalyzer.Tokenize("Привет мир");

        Assert.Equal(2, tokens.Count);
        Assert.Equal("привет", tokens[0]);
    }

    [Fact]
    public void Stem_LeavesWordsEndingInSsAlone()
    {
        Assert.Equal("class", TextAnalyzer.Stem("class"));
        Assert.Equal("policy", TextAnalyzer.Stem("policies"));
    }
}
