using System.Text.RegularExpressions;

namespace DocuMind.API.Services;

/// <summary>
/// Turns text into comparable search terms: lower case, no stop words, light stemming.
/// The same rules are applied to questions and to document chunks so they match each other.
/// </summary>
public static partial class TextAnalyzer
{
    private static readonly HashSet<string> StopWords = new(StringComparer.Ordinal)
    {
        "a", "an", "the", "and", "or", "of", "to", "in", "on", "for", "with", "at", "by", "from", "as",
        "is", "are", "was", "were", "be", "been", "being", "do", "does", "did", "have", "has", "had",
        "what", "which", "who", "whom", "how", "when", "where", "why",
        "i", "you", "he", "she", "it", "we", "they", "me", "us", "them", "my", "your", "our", "their", "its",
        "this", "that", "these", "those", "there", "here", "about", "can", "could", "should", "would",
        "will", "shall", "may", "might", "if", "then", "than", "so", "not", "no"
    };

    [GeneratedRegex(@"[\p{L}\p{N}]+")]
    private static partial Regex TokenRegex();

    public static List<string> Tokenize(string? text)
    {
        var tokens = new List<string>();
        if (string.IsNullOrWhiteSpace(text))
        {
            return tokens;
        }

        foreach (Match match in TokenRegex().Matches(text))
        {
            var raw = match.Value.ToLowerInvariant();
            if (StopWords.Contains(raw))
            {
                continue;
            }

            // Single letters are noise, but a single digit can matter ("5 days").
            if (raw.Length < 2 && !char.IsDigit(raw[0]))
            {
                continue;
            }

            tokens.Add(Stem(raw));
        }

        return tokens;
    }

    /// <summary>A deliberately tiny stemmer: policies -> policy, leaves -> leave.</summary>
    public static string Stem(string token)
    {
        if (token.Length > 4 && token.EndsWith("ies", StringComparison.Ordinal))
        {
            return token[..^3] + "y";
        }

        if (token.Length > 3 && token.EndsWith('s') && !token.EndsWith("ss", StringComparison.Ordinal))
        {
            return token[..^1];
        }

        return token;
    }
}
