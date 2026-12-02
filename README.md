# DocuMind

AI-powered document intelligence. Upload PDF, DOCX and TXT files, then ask questions and get answers grounded in your own documents, with the document name and page number that support each answer.

Built as a full-stack learning project: **React + TypeScript + Tailwind**, **ASP.NET Core (.NET 10) Web API**, **SQL Server + Entity Framework Core**, **ASP.NET Core Identity + JWT**, and a **RAG** (retrieval-augmented generation) pipeline with a pluggable LLM provider.

## Features

- Register, log in, log out. Private routes and APIs.
- Upload PDF, DOCX and TXT files with size, extension and content validation.
- List, search (by name or content), preview and delete your documents.
- Ask questions about one or more selected documents. Answers cite document and page.
- Conversation history you can reopen and continue.
- Dashboard with document, storage and usage statistics.
- Every query is scoped to the signed-in user. Nobody can read another user's documents or chats.
- Works without an AI key: chat then returns the best matching excerpts instead of a generated answer.

## How a question is answered

1. You pick documents and ask a question.
2. The API checks that you own every selected document.
3. The question is matched against the stored text chunks (BM25 keyword ranking).
4. The top chunks and your question go to the LLM with instructions to answer only from them and to say so when the answer is not there.
5. The reply is parsed for its cited excerpts, citation numbers are matched to the source cards, and the exchange is saved.

## Prerequisites

| Tool | Version | Check |
|---|---|---|
| .NET SDK | 10 | `dotnet --version` |
| Node.js | 22 or newer | `node --version` |
| Docker | any recent | `docker --version` |
| Git | any recent | `git --version` |

## Quick start

Run each block from the repository root unless it says otherwise.

### 1. Start SQL Server (Docker)

```bash
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
# Edit .env and choose your own SA password (8+ characters with upper, lower, digit and symbol).
docker compose up -d
docker compose logs -f sqlserver   # wait for "SQL Server is now ready for client connections", then Ctrl+C
```

### 2. Give the API its secrets

Secrets live in .NET user-secrets, outside the repository. Use the same SA password you put in `.env`.

```bash
cd backend/DocuMind.API
dotnet user-secrets set "Jwt:Key" "<any random string of 32 or more characters>"
dotnet user-secrets set "ConnectionStrings:DefaultConnection" 'Server=localhost,1433;Database=DocuMind;User Id=sa;Password=<your SA password>;TrustServerCertificate=True'
```

Ways to make a random key:

```bash
openssl rand -base64 48                                              # bash, zsh, Git Bash
```
```powershell
[guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")    # PowerShell
```

Use single quotes around the connection string in bash and PowerShell, so characters such as `!` and `;` are not interpreted by the shell.

### 3. Create the database tables

```bash
dotnet tool install --global dotnet-ef     # once per machine
dotnet ef migrations add InitialCreate     # run inside backend/DocuMind.API
```

Commit the generated `Migrations` folder. In Development the API applies pending migrations on startup. You can also apply them yourself with `dotnet ef database update`.

### 4. (Optional) Connect an AI model

Skip this to try the app in excerpt mode. To get generated answers, set a key and match the provider and model:

```bash
dotnet user-secrets set "Llm:ApiKey" "<your API key>"
dotnet user-secrets set "Llm:Provider" "Anthropic"          # or "OpenAI"
dotnet user-secrets set "Llm:Model" "<a model name from that provider>"
```

The default provider is Anthropic with the model in `appsettings.json`. For an OpenAI-compatible server such as a local Ollama, use provider `OpenAI`, set `Llm:BaseUrl` (for example `http://localhost:11434/v1`), and use any non-empty key.

### 5. Run the API

```bash
dotnet run                       # inside backend/DocuMind.API, listens on http://localhost:5080
```

Health check: `http://localhost:5080/health`. In Development the OpenAPI document is at `/openapi/v1.json`.

### 6. Run the web app

```bash
cd frontend/documind-client
npm install
npm run dev                      # http://localhost:5173, forwards /api to the API
```

Open http://localhost:5173, create an account, upload a document and ask a question.

### 7. Run the tests

```bash
dotnet test DocuMind.slnx        # from the repository root
cd frontend/documind-client && npm run lint && npm run build
```

## Configuration reference

Set values with user-secrets in development. In a deployed environment use environment variables, where `:` becomes `__` (for example `Jwt__Key`).

| Key | Purpose | Default |
|---|---|---|
| `Jwt:Key` | Token signing key, 32+ characters. **Required.** | none |
| `Jwt:Issuer`, `Jwt:Audience`, `Jwt:ExpiryMinutes` | Token settings | `DocuMind`, `DocuMind.Client`, `120` |
| `ConnectionStrings:DefaultConnection` | SQL Server connection. **Required.** | none |
| `Storage:RootPath` | Where uploads are saved (outside any public folder) | `App_Data/uploads` |
| `Storage:MaxFileSizeBytes` | Upload size limit | 10 MB |
| `Llm:Provider` | `Anthropic` or `OpenAI` | `Anthropic` |
| `Llm:ApiKey` | Empty means excerpt mode | empty |
| `Llm:Model`, `Llm:MaxTokens`, `Llm:TopK` | Model name, answer length cap, chunks sent as context | see `appsettings.json` |
| `Llm:BaseUrl` | Override the provider address | provider default |
| `Cors:AllowedOrigins` | Origins allowed to call the API directly | `http://localhost:5173` |

## Project layout

```
DocuMind/
  backend/DocuMind.API/
    Controllers/    HTTP endpoints: validate input, call a service, return a result
    Services/       Business rules: upload, extraction, chunking, retrieval, chat, dashboard
    Data/           AppDbContext (EF Core model, relationships, indexes)
    Models/         Entities: user, document, chunk, conversation, message
    DTOs/           Request and response shapes
    Middleware/     Central exception handling
    Helpers/        Options, file signature checks, small utilities
  frontend/documind-client/
    src/pages/      Dashboard, Documents, Preview, Chat, History, Login, Register
    src/components/ Reusable UI pieces
    src/services/   Axios API layer
    src/context/    Auth state
    src/hooks/      Data fetching and small hooks
  tests/DocuMind.Tests/   xUnit tests for the pure logic
  docs/                   API contract and the day-by-day build guide
  docker-compose.yml      SQL Server for local development
```

## API summary

Full details and types are in [docs/API_CONTRACT.md](docs/API_CONTRACT.md). A ready-made set of requests for VS Code, Rider and Visual Studio is in `backend/DocuMind.API/DocuMind.API.http`.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Sign in and receive a JWT |
| GET | `/api/documents` | List your documents (`?search=`) |
| POST | `/api/documents/upload` | Upload and process a file |
| GET | `/api/documents/{id}` | Document details |
| GET | `/api/documents/{id}/file` | Original file, for preview |
| GET | `/api/documents/{id}/text` | Extracted text chunks |
| DELETE | `/api/documents/{id}` | Delete a document |
| POST | `/api/chat/ask` | Ask a question about selected documents |
| GET | `/api/chat/conversations` | Chat history |
| GET | `/api/chat/{id}/messages` | Messages in a conversation |
| DELETE | `/api/chat/{id}` | Delete a conversation |
| GET | `/api/dashboard/stats` | Dashboard statistics |

## Security notes

- Passwords are hashed by ASP.NET Core Identity. Accounts lock for 10 minutes after 5 failed sign-ins.
- The user id always comes from the validated JWT, never from the request body. Documents and conversations that belong to someone else return 404.
- Uploads are checked by extension, size and file signature. They are stored under server-generated names outside any public folder and are only served to their owner.
- Secrets (JWT key, database password, AI key) are never in source control or in the frontend bundle.
- Errors shown to the client are safe messages. Details go to the server log.
- Rate limits protect sign-in, uploads and questions.
- Only the few most relevant text chunks are sent to the AI provider, never whole documents.

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| API stops at startup with "Jwt:Key is missing" or "ConnectionStrings:DefaultConnection is missing" | Run step 2. User-secrets are per project, so run them inside `backend/DocuMind.API`. |
| Requests fail with "Invalid object name 'AspNetUsers'" | The tables do not exist yet. Run step 3. |
| `dotnet ef` fails to connect | The SQL Server container is not running or the password in the connection string differs from `.env`. |
| `dotnet ef migrations add` is slow or errors after the first migration | `dotnet ef` starts the app, and in Development the app applies migrations. Keep the SQL Server container running. |
| SQL Server container exits at once | The SA password is too weak, or on Apple Silicon Docker Desktop needs x86 emulation enabled. |
| Port 1433 already in use | Stop the other SQL Server, or change the port mapping in `docker-compose.yml` and the connection string. |
| Upload says the file is "too large" | The limit is 10 MB. Change `Storage:MaxFileSizeBytes` and `[RequestSizeLimit]` in `DocumentsController` together. |
| PDF uploads but is marked Failed with "No text could be extracted" | The PDF is a scan (images only). OCR is not included. |
| Chat returns "best matching passages" instead of an answer | No `Llm:ApiKey` is set. That is excerpt mode, which is intentional. |
| Chat shows "The AI service returned an error" | See the API log: usually a wrong model name for the chosen provider, or an invalid key. |
| Browser shows CORS errors | Use `npm run dev`, which proxies `/api`. If you call the API directly, add your origin to `Cors:AllowedOrigins`. |

## Next steps

See [docs/BUILD_GUIDE.md](docs/BUILD_GUIDE.md) for the 18-day plan that walks through every part of this project, including the embeddings and semantic search extension.
