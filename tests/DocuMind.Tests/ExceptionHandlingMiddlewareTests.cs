using DocuMind.API.Helpers;
using DocuMind.API.Middleware;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;

namespace DocuMind.Tests;

public class ExceptionHandlingMiddlewareTests
{
    private static async Task<(int Status, string Body)> RunAsync(RequestDelegate next)
    {
        var middleware = new ExceptionHandlingMiddleware(next, NullLogger<ExceptionHandlingMiddleware>.Instance);
        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();

        await middleware.InvokeAsync(context);

        context.Response.Body.Position = 0;
        var body = await new StreamReader(context.Response.Body).ReadToEndAsync();
        return (context.Response.StatusCode, body);
    }

    [Fact]
    public async Task RequestsThatSucceedAreLeftAlone()
    {
        var (status, body) = await RunAsync(_ => Task.CompletedTask);

        Assert.Equal(200, status);
        Assert.Equal(string.Empty, body);
    }

    [Fact]
    public async Task AppExceptionsShowTheirMessageAndStatusCode()
    {
        var (status, body) = await RunAsync(_ => throw new AppException(404, "Document not found."));

        Assert.Equal(404, status);
        Assert.Contains("Document not found.", body);
    }

    [Fact]
    public async Task UnexpectedExceptionsGiveAGenericMessageAndNeverLeakDetails()
    {
        var (status, body) = await RunAsync(_ => throw new InvalidOperationException("password=hunter2 in connection string"));

        Assert.Equal(500, status);
        Assert.DoesNotContain("hunter2", body);
        Assert.Contains("Something went wrong", body);
    }

    [Fact]
    public async Task OversizedRequestsBecomeA413WithAFriendlyMessage()
    {
        var (status, body) = await RunAsync(_ => throw new BadHttpRequestException("Request body too large.", 413));

        Assert.Equal(413, status);
        Assert.Contains("too large", body);
    }
}
