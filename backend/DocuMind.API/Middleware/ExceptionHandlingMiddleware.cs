using DocuMind.API.Helpers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;

namespace DocuMind.API.Middleware;

/// <summary>
/// One place that turns exceptions into consistent ProblemDetails JSON.
/// Expected errors (AppException) show their message; anything else is logged
/// in full on the server and the client only sees a generic message.
/// </summary>
public class ExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlingMiddleware> _logger;

    public ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            _logger.LogInformation("Request cancelled by the client: {Path}", context.Request.Path);
        }
        catch (AppException ex)
        {
            await WriteProblemAsync(context, ex.StatusCode, ex.Message);
        }
        catch (BadHttpRequestException ex)
        {
            // Kestrel throws this when a body is over the request size limit (413) or cannot be read (400).
            var detail = ex.StatusCode == StatusCodes.Status413PayloadTooLarge
                ? "That file is too large. The limit is 10 MB."
                : "The request could not be read.";
            await WriteProblemAsync(context, ex.StatusCode, detail);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled exception for {Method} {Path}", context.Request.Method, context.Request.Path);
            await WriteProblemAsync(context, StatusCodes.Status500InternalServerError,
                "Something went wrong on the server. Try again in a moment.");
        }
    }

    private static async Task WriteProblemAsync(HttpContext context, int status, string detail)
    {
        if (context.Response.HasStarted)
        {
            return;
        }

        var problem = new ProblemDetails
        {
            Status = status,
            Title = ReasonPhrases.GetReasonPhrase(status),
            Detail = detail
        };

        context.Response.StatusCode = status;
        await context.Response.WriteAsJsonAsync(problem);
    }
}
