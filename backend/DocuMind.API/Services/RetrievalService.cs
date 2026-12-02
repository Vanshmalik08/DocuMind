namespace DocuMind.API.Services;

/// <summary>A chunk plus the document details needed to cite it.</summary>
public record ChunkCandidate(int ChunkId, int DocumentId, string DocumentName, int? PageNumber, string Content);

public record ScoredChunk(ChunkCandidate Chunk, double Score);

public interface IRetrievalService
{
    IReadOnlyList<ScoredChunk> Rank(string question, IReadOnlyList<ChunkCandidate> candidates, int topK);
}

/// <summary>
/// Keyword retrieval with BM25 scoring. BM25 rewards chunks that contain rare question terms
/// many times, and softly penalises very long chunks. It is a real ranking function, not just
/// "count the matches", and it needs no embeddings, so it is the right first stage of the RAG pipeline.
/// Chunks that share no term with the question score zero and are never returned.
/// </summary>
public class RetrievalService : IRetrievalService
{
    private const double K1 = 1.5;
    private const double B = 0.75;

    public IReadOnlyList<ScoredChunk> Rank(string question, IReadOnlyList<ChunkCandidate> candidates, int topK)
    {
        var terms = TextAnalyzer.Tokenize(question).Distinct().ToList();
        if (terms.Count == 0 || candidates.Count == 0 || topK <= 0)
        {
            return Array.Empty<ScoredChunk>();
        }

        var tokenized = candidates.Select(c => TextAnalyzer.Tokenize(c.Content)).ToList();
        var termFrequencies = tokenized
            .Select(tokens => tokens.GroupBy(t => t).ToDictionary(g => g.Key, g => g.Count()))
            .ToList();

        var averageLength = tokenized.Average(t => (double)t.Count);
        if (averageLength <= 0)
        {
            return Array.Empty<ScoredChunk>();
        }

        double total = candidates.Count;
        var documentFrequency = terms.ToDictionary(
            term => term,
            term => termFrequencies.Count(tf => tf.ContainsKey(term)));

        var results = new List<ScoredChunk>();
        for (var i = 0; i < candidates.Count; i++)
        {
            double score = 0;
            foreach (var term in terms)
            {
                if (!termFrequencies[i].TryGetValue(term, out var frequency))
                {
                    continue;
                }

                double n = documentFrequency[term];
                var idf = Math.Log(1 + (total - n + 0.5) / (n + 0.5));
                var lengthNorm = 1 - B + B * tokenized[i].Count / averageLength;
                score += idf * (frequency * (K1 + 1)) / (frequency + K1 * lengthNorm);
            }

            if (score > 0)
            {
                results.Add(new ScoredChunk(candidates[i], score));
            }
        }

        return results
            .OrderByDescending(r => r.Score)
            .ThenBy(r => r.Chunk.DocumentId)
            .ThenBy(r => r.Chunk.ChunkId)
            .Take(topK)
            .ToList();
    }
}
