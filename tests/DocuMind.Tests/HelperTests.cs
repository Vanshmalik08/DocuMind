using System.Security.Claims;
using System.Text;
using DocuMind.API.Helpers;
using DocuMind.API.Services;

namespace DocuMind.Tests;

public class FileSignatureValidatorTests
{
    private static byte[] Ascii(string text) => Encoding.ASCII.GetBytes(text);

    [Fact]
    public void PdfMustStartWithThePdfSignature()
    {
        Assert.True(FileSignatureValidator.IsValid(".pdf", Ascii("%PDF-1.7 rest of the file")));
        Assert.False(FileSignatureValidator.IsValid(".pdf", Ascii("<html>not a pdf</html>")));
    }

    [Fact]
    public void DocxMustBeAZipArchive()
    {
        Assert.True(FileSignatureValidator.IsValid(".docx", new byte[] { 0x50, 0x4B, 0x03, 0x04, 0x14, 0x00 }));
        Assert.False(FileSignatureValidator.IsValid(".docx", Ascii("%PDF-1.7")));
    }

    [Fact]
    public void TxtMustLookLikeTextNotBinary()
    {
        Assert.True(FileSignatureValidator.IsValid(".txt", Ascii("Employees receive 20 days of leave.")));
        Assert.False(FileSignatureValidator.IsValid(".txt", new byte[] { 0x4D, 0x5A, 0x00, 0x03, 0x00 })); // has NUL bytes
    }

    [Fact]
    public void EmptyFilesAndUnknownExtensionsAreRejected()
    {
        Assert.False(FileSignatureValidator.IsValid(".pdf", Array.Empty<byte>()));
        Assert.False(FileSignatureValidator.IsValid(".exe", Ascii("MZ anything")));
    }
}

public class ClaimsPrincipalExtensionsTests
{
    private static ClaimsPrincipal PrincipalWith(params Claim[] claims) =>
        new(new ClaimsIdentity(claims, "test"));

    [Fact]
    public void GetUserId_ReadsTheSubClaimFromTheToken()
    {
        var principal = PrincipalWith(new Claim("sub", "user-1"));

        Assert.Equal("user-1", principal.GetUserId());
    }

    [Fact]
    public void GetUserId_FallsBackToTheNameIdentifierClaim()
    {
        var principal = PrincipalWith(new Claim(ClaimTypes.NameIdentifier, "user-2"));

        Assert.Equal("user-2", principal.GetUserId());
    }

    [Fact]
    public void GetUserId_ThrowsA401WhenThereIsNoUserId()
    {
        var ex = Assert.Throws<AppException>(() => PrincipalWith().GetUserId());

        Assert.Equal(401, ex.StatusCode);
    }
}

public class ConversationMappingTests
{
    [Fact]
    public void ReadDocumentIds_ParsesAJsonArray()
    {
        Assert.Equal(new[] { 1, 2 }, ConversationMapping.ReadDocumentIds("[1,2]"));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not json")]
    [InlineData("{\"a\":1}")]
    public void ReadDocumentIds_ReturnsAnEmptyListForMissingOrBrokenJson(string? json)
    {
        Assert.Empty(ConversationMapping.ReadDocumentIds(json));
    }

    [Fact]
    public void ToDto_CopiesTheFieldsAndParsesTheDocumentIds()
    {
        var created = new DateTime(2026, 1, 2, 3, 4, 5, DateTimeKind.Utc);

        var dto = ConversationMapping.ToDto(7, "Leave policy", created, created.AddHours(1), 4, "[3]");

        Assert.Equal(7, dto.Id);
        Assert.Equal("Leave policy", dto.Title);
        Assert.Equal(4, dto.MessageCount);
        Assert.Equal(new[] { 3 }, dto.DocumentIds);
        Assert.Equal(created.AddHours(1), dto.UpdatedAt);
    }
}
