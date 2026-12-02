using DocuMind.API.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace DocuMind.API.Data;

// IdentityUserContext gives us the Identity user tables without the role tables we do not use.
public class AppDbContext : IdentityUserContext<ApplicationUser>
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Document> Documents => Set<Document>();
    public DbSet<DocumentChunk> DocumentChunks => Set<DocumentChunk>();
    public DbSet<Conversation> Conversations => Set<Conversation>();
    public DbSet<Message> Messages => Set<Message>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        base.ConfigureConventions(configurationBuilder);

        // SQL Server gives DateTime values back with Kind = Unspecified, and the JSON serializer writes those
        // without a trailing "Z". A browser then reads them as local time and shows every date shifted by
        // the user's UTC offset. Marking them as UTC on the way out fixes that for every DateTime column.
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
    }

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<ApplicationUser>(e =>
        {
            e.Property(u => u.FullName).HasMaxLength(100).IsRequired();
        });

        builder.Entity<Document>(e =>
        {
            e.Property(d => d.FileName).HasMaxLength(255).IsRequired();
            e.Property(d => d.StoredFileName).HasMaxLength(100).IsRequired();
            e.Property(d => d.FileType).HasMaxLength(10).IsRequired();
            e.Property(d => d.ProcessingStatus).HasConversion<string>().HasMaxLength(20);
            e.Property(d => d.ProcessingError).HasMaxLength(500);

            e.HasOne(d => d.User)
                .WithMany(u => u.Documents)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasIndex(d => new { d.UserId, d.UploadedAt });
        });

        builder.Entity<DocumentChunk>(e =>
        {
            e.HasOne(c => c.Document)
                .WithMany(d => d.Chunks)
                .HasForeignKey(c => c.DocumentId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasIndex(c => new { c.DocumentId, c.ChunkIndex });
        });

        builder.Entity<Conversation>(e =>
        {
            e.Property(c => c.Title).HasMaxLength(200).IsRequired();

            e.HasOne(c => c.User)
                .WithMany(u => u.Conversations)
                .HasForeignKey(c => c.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasIndex(c => new { c.UserId, c.UpdatedAt });
        });

        builder.Entity<Message>(e =>
        {
            e.Property(m => m.Role).HasConversion<string>().HasMaxLength(20);

            e.HasOne(m => m.Conversation)
                .WithMany(c => c.Messages)
                .HasForeignKey(m => m.ConversationId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}

/// <summary>Stores DateTime values unchanged and reads them back as UTC.</summary>
public class UtcDateTimeConverter : ValueConverter<DateTime, DateTime>
{
    public UtcDateTimeConverter()
        : base(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc))
    {
    }
}
