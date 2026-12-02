namespace DocuMind.API.Helpers;

/// <summary>
/// An error whose message is safe to show to the client. The exception middleware
/// turns it into a ProblemDetails response with the given status code.
/// </summary>
public class AppException : Exception
{
    public int StatusCode { get; }

    public AppException(int statusCode, string message) : base(message)
    {
        StatusCode = statusCode;
    }
}
