# DocuMind: 18-day build guide

This guide maps the DocuMind roadmap onto the code in this repository, one day at a time.

## Read this first

**What exists.** Every feature in the roadmap is already written except Day 13 (embeddings), which is a guided extension. So the work is not typing it all from scratch. Your job each day is to **read it, run it, change it, and explain it**. That is what turns a working project into something you understand.

**Two ways to use the guide.**

- **Study and extend (default).** Follow each day below. Read the listed files, run the checks, do the exercise.
- **Rebuild from scratch (harder, more learning).** Create an empty copy of the solution, build each day's deliverable yourself, and open the reference files only when you are stuck.

**The rule for moving on.** Do not start the next day until you can answer that day's "Explain it" questions out loud without looking at the code. The roadmap says it best: use AI as a coding assistant, not as a substitute for understanding.

**Verification status (delete this box before you publish the repo).**

- The React app builds and lints cleanly.
- 78 backend unit tests passed in a harness that covers the pure-logic layer: retrieval, chunking, prompts, answer and citation parsing, LLM clients, error middleware and helpers.
- The code that touches the database, Identity, PdfPig and Open XML was reviewed but **not compiled or run** when this scaffold was prepared, because package downloads were unavailable. Your first `dotnet build` on Day 1 is therefore a real checkpoint. If it reports errors, read them carefully (they name the file and line) and fix them one at a time.

**If time is tight.** The roadmap's cut line: complete authentication, document upload, text extraction, basic retrieval and chat before any optional polish. In this guide that means Days 1 to 12, then Day 14. Skip Day 13 and Day 18's deployment first.

## Daily routine

1. Read the day's goal and open the listed files.
2. Run the "Do" steps and the "Check".
3. Do the exercise (or the stretch if you have time).
4. Answer the "Explain it" questions, then fill in one row of the explain-sheet at the end of this guide.
5. Commit: `git add -A && git commit -m "Day N: <what you did>"`.

---

## Day 1: Environment and project setup

**Roadmap goal:** install tools, create the .NET solution and the React app.

**Study:** `DocuMind.slnx`, `backend/DocuMind.API/DocuMind.API.csproj`, `frontend/documind-client/package.json`, `docker-compose.yml`, `.gitignore`, `.env.example`.

**Do:**
1. Check versions: `dotnet --version` (10.x), `node --version`, `npm --version`, `docker --version`.
2. Follow README steps 1 and 2: start SQL Server in Docker and set the two required secrets.
3. `dotnet build DocuMind.slnx`. Fix any errors it reports.
4. In `frontend/documind-client`: `npm install`, then `npm run build`.
5. If there is no `.git` folder, run `git init`. Make your first commit.

**Check:** both builds succeed and `docker ps` shows `documind-sql` running.

**Explain it:**
- Why are the backend, frontend and tests separate projects in one repository?
- What does `.gitignore` exclude, and why is `.env` on that list?
- Why does SQL Server run in Docker instead of being installed directly?

---

## Day 2: ASP.NET Core fundamentals

**Roadmap goal:** controllers, services, dependency injection, DTOs and configuration.

**Study:** `Program.cs` (service registration, then the middleware pipeline), `Controllers/DashboardController.cs` (the smallest controller), `Services/DashboardService.cs`, `DTOs/`, `Helpers/Options.cs` with `appsettings.json` (the options pattern), `Helpers/ClaimsPrincipalExtensions.cs`.

**Do:** trace one request on paper: `GET /api/dashboard/stats` from the HTTP request, through the middleware, the controller, the service, and back to JSON.

**Exercise:** add `GET /api/dashboard/ping` that returns a new DTO record `PingDto(string Status, DateTime ServerTimeUtc)`. Put the DTO in `DTOs/`, and call the endpoint from `DocuMind.API.http`.

**Check:** the endpoint returns 401 without a token. (You can get a token on Day 5.)

**Explain it:**
- What do `AddScoped` and `AddSingleton` mean, and why are the services that use `AppDbContext` scoped?
- What does `[ApiController]` do for you?
- Why does the order of `app.Use...` calls in `Program.cs` matter?
- Why return DTOs instead of entity classes?

---

## Day 3: Database modeling

**Roadmap goal:** create entities and configure EF Core.

**Study:** `Models/*.cs`, `Data/AppDbContext.cs`. Notice the Fluent API: required fields and max lengths, enums stored as strings, indexes on `(UserId, UploadedAt)`, cascade deletes, and the `UtcDateTimeConverter`.

**Do:** draw the entity relationship diagram by hand: User to Documents to DocumentChunks, and User to Conversations to Messages. Mark every foreign key and every cascade delete.

**Exercise:** before Day 4, write down the table and column definitions you expect EF to generate (types, nullability, indexes). Tomorrow you will compare your prediction to the real migration.

**Check:** you can explain every line in `OnModelCreating`.

**Explain it:**
- What is the difference between a navigation property and a foreign key property?
- What happens to chunks when a document is deleted, and where is that defined?
- Why is `PageNumber` nullable?
- Why does the context inherit from `IdentityUserContext` rather than `DbContext`?

---

## Day 4: Migrations and CRUD

**Roadmap goal:** create the SQL Server database and the document CRUD endpoints.

**Study:** `Services/DocumentService.cs` (list, get, delete) and `Controllers/DocumentsController.cs`. Pay attention to the single `Where(d => d.UserId == userId)` that starts each query.

**Do:**
1. `dotnet tool install --global dotnet-ef`.
2. In `backend/DocuMind.API`: `dotnet ef migrations add InitialCreate`. Open the generated `Migrations/` files and compare with your Day 3 prediction.
3. `dotnet run`. In Development the app applies the migration.
4. Connect with Azure Data Studio, SSMS or the VS Code SQL extension (server `localhost,1433`, user `sa`). Confirm the tables: `AspNetUsers`, `Documents`, `DocumentChunks`, `Conversations`, `Messages`.

**Exercise (the migration workflow):** add `public string? Description { get; set; }` to `Document` with `HasMaxLength(500)` in the context. Run `dotnet ef migrations add AddDocumentDescription`, read the `Up` and `Down` methods, apply it, look at the new column, then undo it: `dotnet ef database update InitialCreate` followed by `dotnet ef migrations remove`. Remove the property again.

**Check:** the tables exist and `GET /api/documents` without a token returns 401. A full CRUD test needs a token, so finish it after Day 5.

**Explain it:**
- What is a migration, and what do `Up` and `Down` do?
- Why is `AsNoTracking()` used on read-only queries?
- Why does a request for someone else's document return 404 instead of 403?

---

## Day 5: Authentication

**Roadmap goal:** register, log in and protect API routes.

**Study:** `Controllers/AuthController.cs`, `Services/TokenService.cs`, the Identity and JwtBearer sections of `Program.cs`, `Helpers/ClaimsPrincipalExtensions.cs`.

**Do:**
1. Open `DocuMind.API.http`. Register a user, log in, and paste the token into `@token`.
2. Call `GET /api/auth/me` with and without the token.
3. Decode the middle part of the token (it is base64url JSON). Find `sub`, `email`, `name`, `jti`, `iss`, `aud`, `exp`.
4. Look at the `AspNetUsers` row. Find the password hash. Notice there is no plain password.
5. Enter a wrong password five times, then the right one.

**Exercise:** set `Jwt:ExpiryMinutes` to `1` in user-secrets. Wait about two minutes (there is a one-minute clock skew) and call `/api/auth/me` again. Put it back to `120`.

**Check:** wrong password gives 401, and after five wrong attempts even the right password gives 401 for 10 minutes. The tables now fill up. Go back to Day 4 and finish the CRUD check.

**Explain it:**
- What is in a JWT, and why is it signed but not encrypted?
- Why does login return the same message for "no such user" and "wrong password"?
- Why must the user id come from the token and never from the request body?
- What does `MapInboundClaims = false` change?

---

## Day 6: File upload

**Roadmap goal:** upload endpoint, validation and private storage.

**Study:** `DocumentService.UploadAsync`, `Helpers/FileSignatureValidator.cs`, `Helpers/Options.cs` (`StorageOptions`), the `[RequestSizeLimit]` and `[EnableRateLimiting]` attributes on `DocumentsController.Upload`. The scaffold already extracts text during upload. Day 12 studies how.

**Do:**
1. Upload a PDF, a DOCX and a TXT through your HTTP client or Postman (multipart form, field name `file`).
2. Look in `backend/DocuMind.API/App_Data/uploads`. Notice the generated GUID file names.
3. Try an `.exe` file (expect 415), an `.exe` renamed to `.pdf` (expect 415, content mismatch), and a file over 10 MB (expect 413).

**Exercise (optional stretch):** support `.md` files as plain text. You will touch the allowed extensions, content types, the signature check, the extractor, a test, and the frontend `accept` list. That is a good end-to-end change.

**Check:** valid files return 201 with `processingStatus` of `Ready`, and invalid files return clear errors.

**Explain it:**
- Why generate the stored file name on the server?
- Why check the file's first bytes instead of trusting the extension or the browser's content type?
- Why is the upload folder outside any publicly served directory?

---

## Day 7: React foundation

**Roadmap goal:** routing, layout, sidebar and reusable components.

**Study:** `src/main.tsx`, `src/App.tsx` (nested routes and `Outlet`), `src/components/Layout.tsx` (sidebar on large screens, drawer on small ones), `src/components/Page.tsx`, `src/index.css`, `vite.config.ts` (the `/api` proxy).

**Do:** `npm run dev`, open http://localhost:5173 and click through the pages.

**Exercise:** add a `/about` route with a small page and a sidebar link.

**Check:** `npm run lint` and `npm run build` pass. TypeScript will tell you if your route or component is wrong.

**Explain it:**
- What does `Outlet` do in a layout route?
- Why does the Vite dev server proxy `/api` to the backend?
- What is the difference between a component's props and its state?

---

## Day 8: Frontend authentication

**Roadmap goal:** login and register pages and auth state.

**Study:** `src/context/AuthContext.tsx`, `src/services/tokenStore.ts`, `src/services/api.ts` (the request and response interceptors), `src/components/ProtectedRoute.tsx`, `src/pages/LoginPage.tsx`, `src/pages/RegisterPage.tsx`, `src/utils/validation.ts`.

**Do:** register, refresh the page (you stay signed in), log out, then open `/documents` while signed out. You should be sent to the login page and returned to `/documents` after signing in.

**Exercise:** register with a weak password and watch the server's field errors appear under the right input. Then trace how `getFieldErrors` in `api.ts` makes that work.

**Check:** the whole sign-in flow works, and an expired or invalid token signs you out automatically.

**Explain it:**
- Where is the token stored, and what is the trade-off versus an httpOnly cookie? (The comment at the top of `AuthContext.tsx` explains it.)
- What does the response interceptor do on a 401?
- How do `ProtectedRoute` and `GuestRoute` differ?

---

## Day 9: Dashboard and document library UI

**Roadmap goal:** build the dashboard and document listing UI.

**Study:** `src/pages/DashboardPage.tsx`, `src/pages/DocumentsPage.tsx`, `src/components/UploadDropzone.tsx`, `StatusBadge.tsx`, `SearchInput.tsx`, `ConfirmDialog.tsx`, `src/hooks/useAsync.ts`, `useDebounce.ts`, `useDocumentList.ts`, `src/utils/format.ts`.

**Do:** read `useAsync.ts` slowly. It is the one data-fetching pattern the whole app uses: a new fetcher cancels the old request, and stale responses are ignored.

**Exercise:** add a client-side sort toggle (newest first or name A to Z) to `DocumentsPage`.

**Check:** the library lists, searches (debounced), and deletes with a confirmation.

**Explain it:**
- Why debounce the search box?
- What bug does the `useAsync` pattern prevent? (Think: two requests in flight, the slower one arrives last.)
- Why is the type of every API response written in `src/types/index.ts`?

---

## Day 10: Frontend and API integration

**Roadmap goal:** connect upload and document listing to the endpoints.

**Study:** `src/services/documentService.ts` (`FormData`, upload progress, blob download), `DocumentsPage.tsx` (upload flow), `src/pages/DocumentPreviewPage.tsx`, `src/hooks/useObjectUrl.ts`, `src/components/PassageList.tsx`.

**Do:** upload one file of each type from the UI. Preview the PDF. Preview a DOCX or TXT (shown as extracted passages). Search for a word that appears only inside a document. Delete one. Open the browser's Network tab and inspect the `Authorization` header and the multipart request.

**Check:** upload shows progress, errors are readable, and no request works without the token.

**Explain it:**
- Why is the original file fetched as a blob instead of used directly as an `<iframe src>`?
- Why does `useObjectUrl` exist? (Memory: object URLs must be revoked.)
- How does `getErrorMessage` turn a server error into one sentence for the user?

---

## Day 11: Chat interface and LLM call

**Roadmap goal:** build the chat UI and call an LLM API.

**Study:** `src/pages/ChatPage.tsx`, `ChatComposer.tsx`, `DocumentPicker.tsx`, `AnswerBlock.tsx`, `Services/ChatService.cs`, `Services/LlmClients.cs`, `Services/PromptBuilder.cs`.

**Do:**
1. With no `Llm:ApiKey`, ask a question. You get the best matching passages. That is excerpt mode.
2. Set the key, provider and model (README step 4). Restart the API and ask again.
3. Read the API log to see the request flow.

**Exercise:** edit `PromptBuilder.SystemPrompt` so answers are short bullet lists, then update the test that checks the prompt and run `dotnet test`.

**Check:** a question about an uploaded document returns an answer. A question the document cannot answer says so instead of guessing.

**Explain it:**
- Why does the API key stay on the server?
- What does the `ILlmClient` interface buy you? (Swap providers or fake it in a test.)
- How do Anthropic and OpenAI differ in where the system prompt goes?
- The excerpts are labelled "untrusted data" in the system prompt. What attack is that defending against?

---

## Day 12: Text extraction and retrieval

**Roadmap goal:** extract text, chunk it and implement keyword retrieval.

**Study:** `Services/TextExtractor.cs` (PdfPig and Open XML), `ChunkingService.cs` (windows of 1000 characters with 200 overlap, page numbers preserved), `TextAnalyzer.cs` (lowercase, stop words, light stemming), `RetrievalService.cs` (BM25), and the tests `ChunkingServiceTests.cs` and `RetrievalServiceTests.cs`.

**The ranking idea in one paragraph.** BM25 scores a chunk higher when it contains rare question words (rare words are more informative), more times (with diminishing returns), and when the chunk is not unusually long. A chunk that shares no word with the question scores zero and is never returned.

**Do:** upload a multi-page PDF, then call `GET /api/documents/{id}/text` and read the chunks. Ask three questions and note which chunks come back.

**Exercise (a tiny experiment log):** change the chunk size (500, 1000, 1500) and `Llm:TopK` (3, 5, 8). Re-upload, ask the same three questions each time, and record in a small table whether the right page was in the top results.

**Check:** the chunk tests and the retrieval tests pass, and retrieval returns the page you expect.

**Explain it:**
- Why do chunks overlap?
- Why keep the page number on every chunk?
- Give a question where keyword search fails (for example "holiday" versus a document that says "leave").

---

## Day 13: Embeddings and semantic retrieval (extension, not built yet)

**Roadmap goal:** add embeddings and semantic retrieval if time permits.

**Why:** keyword search misses synonyms and paraphrases. Embeddings turn text into vectors so that similar meanings are close together. This is the most valuable day for an AI/ML portfolio, and it is the one part left for you to build.

**Decision you need to make first:** pick an embeddings provider. Options include an OpenAI-compatible endpoint, a provider such as Voyage, or a local model through Ollama. The chat provider setting does not decide this. Anthropic's API does not offer an embeddings endpoint.

**Design (a sketch, not compiled code):**

1. **Interface.** `IEmbeddingClient { Task<float[][]> EmbedAsync(IReadOnlyList<string> texts, CancellationToken ct); }`, with one HTTP implementation next to `LlmClients.cs`, configured under a new `Embeddings` section (`Provider`, `ApiKey`, `Model`, `BaseUrl`).
2. **Storage.** Add `byte[]? Embedding` to `DocumentChunk` (SQL Server `varbinary(max)`, the float32 values written as bytes). New migration: `AddChunkEmbedding`. Leave it nullable so documents uploaded without embeddings still work.
3. **At upload.** After chunking, embed the chunks in batches. If the provider fails, keep the document `Ready` with null embeddings and fall back to keyword retrieval.
4. **At question time.** Embed the question, compute cosine similarity against the candidate chunks in memory (fine for thousands of chunks), then combine with BM25.
5. **Combining.** Reciprocal rank fusion: for each chunk, `score = sum over rankings of 1 / (60 + rank)`. It needs no score normalization.
6. **Keep the seam.** `IRetrievalService.Rank` is the only place retrieval logic lives. Extend it (or add `IHybridRetrievalService`) and leave `ChatService` almost untouched.

**Tests to write first:** cosine similarity (identical vectors give 1, orthogonal give 0), and a hybrid ranking test using made-up vectors so no network is needed.

**Evaluate it (the part that makes this ML engineering):** write 10 questions with the expected document and page. Measure how often the right page is in the top 5 for BM25 alone and for the hybrid. Put the numbers in the README.

**Later:** SQL Server 2025 adds a native vector type. The Docker image used here (2022) does not have it, so in-memory cosine similarity is the right size for this project.

**Explain it:**
- What is an embedding, and what does cosine similarity measure?
- Why combine keyword and semantic search instead of replacing one with the other?
- What breaks if you change the embedding model after documents are already embedded?

---

## Day 14: Citations

**Roadmap goal:** return the source document and page references.

**Study:** `PromptBuilder.SystemPrompt` (the model must mark claims like `[2]` and end with a `SOURCES:` line), `AnswerParser.Parse`, `AnswerParser.RenumberMarkers`, `PromptBuilder.ToSources`, `src/components/SourceStub.tsx`, `AnswerText.tsx`, `src/utils/links.ts`.

**Why `RenumberMarkers` exists:** the model cites excerpts by the numbers it saw in the prompt, for example `[2]` and `[4]`. The UI shows a shorter list of source cards (unused excerpts are left out and excerpts from one page share a card). Without renumbering, `[2]` could light up the wrong card. The tests `RenumberMarkers_*` in `PromptBuilderTests.cs` pin this down.

**Do:** ask a question, hover the numbered markers, click a source card (it opens the preview at that page via `?page=N`). In the database, look at `Messages.SourcesJson`.

**Exercise:** write one more `RenumberMarkers` test for a case you invent, run it, and confirm it passes.

**Check:** every answer shows document name and page, and clicking a citation lands on the right page.

**Explain it:**
- Why are sources built on the server from real chunks and not trusted from the model's text?
- What happens when the model forgets the `SOURCES:` line? (See `Parse_CitesEverythingRetrieved...`.)
- Why strip old markers from the history that is sent back to the model?

---

## Day 15: History and statistics

**Roadmap goal:** persist conversations and show dashboard statistics.

**Study:** `ChatService` (`ListConversationsAsync`, `GetMessagesAsync`, `DeleteConversationAsync`), `ConversationMapping.cs`, `DashboardService.cs`, `src/pages/HistoryPage.tsx`, `DashboardPage.tsx`.

**Do:** ask three questions across two conversations. Reopen one from History and continue it (the last 6 messages go back to the model as context, see `HistoryMessageLimit`). Delete a conversation. Watch the dashboard numbers change.

**Exercise:** add one new statistic, for example "documents by processing status". It touches the DTO, the service query, the TypeScript type and one dashboard card.

**Check:** deleting a conversation removes its messages, and statistics only count your own data.

**Explain it:**
- Why is `DocumentIdsJson` stored in a single column, and what is the trade-off?
- Why does the app convert stored dates to UTC? (See the note in `AppDbContext`.)
- How does the dashboard guarantee one user never sees another's totals?

---

## Day 16: Testing

**Roadmap goal:** write xUnit tests, test API flows and fix integration defects.

**Study:** everything in `tests/DocuMind.Tests`. Notice what is covered (pure logic) and what is not (anything that needs a database).

**Do:** `dotnet test DocuMind.slnx`. Then build a Postman collection (or extend `DocuMind.API.http`) for these flows:

| Flow | Expected |
|---|---|
| Call `/api/documents` with no token | 401 |
| Register an email that already exists | 400 with an `email` error |
| Five wrong passwords, then the right one | 401 while locked |
| Upload an `.exe` | 415 |
| Upload an `.exe` renamed to `.pdf` | 415 |
| Upload an 11 MB file | 413 |
| User B reads or deletes user A's document | 404, and the document still exists |
| User B asks a question about user A's document id | 404 |
| User B reads user A's conversation messages | 404 |
| Ask with 11 document ids, or an empty question | 400 |
| 21 questions in a minute | 429 |

**Exercise:** add a service-level ownership test. A sketch (not compiled): reference the `Microsoft.EntityFrameworkCore.InMemory` package in the test project, build an `AppDbContext` with `UseInMemoryDatabase`, add a document for user A, and assert that `DocumentService.GetAsync` for user B throws an `AppException` with status 404. The `public partial class Program` at the bottom of `Program.cs` is already there for a later `WebApplicationFactory<Program>` integration test.

**Check:** all unit tests pass and every row in the table behaves as expected. Export the Postman collection to `docs/postman/` as your "API test evidence".

**Explain it:**
- Why test ownership at the service level and not only through the UI?
- What does a unit test not catch that an API test does?

---

## Day 17: Hardening and responsive UI

**Roadmap goal:** validation, error handling, logging and responsive styling.

**Walk the security checklist from the roadmap against the code:**

| Roadmap item | Where it is implemented |
|---|---|
| Validate extension, size and real content | `DocumentService.UploadAsync`, `FileSignatureValidator` |
| Server-side file names, store outside public folders | GUID `StoredFileName`, `Storage:RootPath` |
| Enforce ownership on every operation | every service query starts with `UserId == userId` |
| Keep secrets out of source control and the frontend | user-secrets and environment variables, `Jwt:Key` check at startup |
| Safe error messages, diagnostics in the server log | `ExceptionHandlingMiddleware`, `HttpLlmClient` |
| Rate limits and upload limits | `AddRateLimiter` in `Program.cs`, `[RequestSizeLimit]` |
| Do not send unnecessary data to external AI services | only the top chunks are sent, at most 10 documents per question |

**Do:**
1. Resize the browser to a phone width (about 375 px) and use every page. Fix anything that overflows.
2. Trigger errors on purpose (stop the database, send a bad file) and confirm the client sees a friendly message while the API log has the detail and no stack trace reaches the browser.
3. Tab through a page using only the keyboard.

**Exercise:** pick one gap you found and fix it. Write it down in the README under "Known limitations".

**Explain it:**
- What happens when the SQL Server container is stopped mid-request, and what does the user see?
- Where would you add structured logging if you needed it?
- What does CORS protect, and why is it not needed in development here?

---

## Day 18: Release and documentation

**Roadmap goal:** deploy if feasible, write the README and record a demo.

**Do:**
1. Take screenshots (dashboard, library, chat with citations, history) and add them to the README.
2. Record a short demo with this script: register, upload an HR policy PDF, ask "What is the annual leave allowance?", click the citation, open the history, show the dashboard.
3. Walk the final deliverables checklist below.
4. Push to GitHub. Check that no secret is in the history: search for your key and your SA password.

**Deployment (optional).** Nothing here is set up for you, so treat it as the Day 18 task:
- Backend: `dotnet publish -c Release`, or write a multi-stage Dockerfile (SDK image to build, ASP.NET runtime image to run).
- Frontend: `npm run build`, then host the `dist` folder. Set `VITE_API_BASE_URL` at build time and add that site's origin to `Cors:AllowedOrigins`.
- Configuration comes from environment variables: `Jwt__Key`, `ConnectionStrings__DefaultConnection`, `Llm__ApiKey`, `Llm__Provider`, `Llm__Model`, `Cors__AllowedOrigins__0`.
- Run migrations explicitly with `dotnet ef database update` (or a migration bundle). The automatic migration only runs in Development.

**Final deliverables checklist (from the roadmap):**

- [ ] React and TypeScript frontend with responsive pages
- [ ] ASP.NET Core Web API with a clear service structure
- [ ] SQL Server database and EF Core migrations committed
- [ ] Secure registration, login and authorization
- [ ] Document upload, extraction, listing and deletion
- [ ] AI-powered document question answering
- [ ] Source references with document name and page where available
- [ ] Conversation history and dashboard statistics
- [ ] Backend unit tests and API test evidence
- [ ] GitHub repository with setup instructions and screenshots
- [ ] Working demonstration or deployment, if time allows

---

## Explain-sheet

Copy this table into your notes and fill in one row per feature. For every feature you should be able to explain the request flow, the data model, the error cases, the security checks and how you tested it.

| Feature | Request flow | Data model | Error cases | Security checks | How I tested it |
|---|---|---|---|---|---|
| Authentication | | | | | |
| Document upload | | | | | |
| Document list, search, delete | | | | | |
| Text extraction and chunking | | | | | |
| Retrieval | | | | | |
| Chat and citations | | | | | |
| History | | | | | |
| Dashboard | | | | | |

## When you are stuck

1. Read the exact error message, including the file and line.
2. Reproduce it with the smallest request (an `.http` request is ideal).
3. Check the API log, then the browser's Network and Console tabs.
4. Ask for help with the error text, what you expected, and what you tried. Understanding the fix matters more than having it.
