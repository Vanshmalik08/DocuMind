# DocuMind API contract

Single source of truth shared by the ASP.NET Core backend and the React client.
All JSON is camelCase. Enums are serialized as strings. Dates are ISO 8601 UTC strings.
All endpoints except `/api/auth/register` and `/api/auth/login` need `Authorization: Bearer <jwt>`.

## Errors

Every error is an RFC 7807 problem details body:

```json
{ "title": "Validation failed", "status": 400, "detail": "Human readable message", "errors": { "email": ["Email is invalid."] } }
```

`errors` is only present for validation failures (400). Other statuses used: 401 (no or bad token),
404 (not found OR not owned by the caller), 413 (file too large), 415 (unsupported file type),
429 (rate limited), 502 (LLM provider failed), 500 (unexpected).

## Auth

| Method | Path | Body | Response |
|---|---|---|---|
| POST | /api/auth/register | `{ fullName, email, password }` | 201 `AuthResponse` |
| POST | /api/auth/login | `{ email, password }` | 200 `AuthResponse` |
| GET | /api/auth/me | - | 200 `UserDto` |

```ts
type UserDto = { id: string; fullName: string; email: string };
type AuthResponse = { token: string; expiresAt: string; user: UserDto };
```

Password rules: min 8 chars, at least one upper, one lower, one digit.

## Documents

```ts
// "Pending" is reserved for future background processing. Today the API only returns the other three.
type ProcessingStatus = "Pending" | "Processing" | "Ready" | "Failed";
type DocumentDto = {
  id: number;
  fileName: string;
  fileType: "pdf" | "docx" | "txt";
  sizeBytes: number;
  uploadedAt: string;
  processingStatus: ProcessingStatus;
  processingError: string | null;
  pageCount: number | null;   // null for docx/txt
  chunkCount: number;
};
type ChunkDto = { chunkIndex: number; pageNumber: number | null; content: string };
type DocumentTextDto = { documentId: number; chunks: ChunkDto[] };
```

| Method | Path | Notes | Response |
|---|---|---|---|
| GET | /api/documents?search=term | newest first, `search` matches the file name or any extracted text | 200 `DocumentDto[]` |
| POST | /api/documents/upload | multipart/form-data, field name `file`, max 10 MB, .pdf .docx .txt | 201 `DocumentDto` |
| GET | /api/documents/{id} | | 200 `DocumentDto` |
| GET | /api/documents/{id}/file | raw bytes, correct Content-Type, needs the bearer header so fetch it as a blob | 200 binary |
| GET | /api/documents/{id}/text | extracted text chunks, for previewing docx/txt | 200 `DocumentTextDto` |
| DELETE | /api/documents/{id} | removes file, chunks | 204 |

Upload processes the file synchronously (extract and chunk; embeddings are a Day 13 extension), so the response
already has `processingStatus` of `Ready` or `Failed`.

## Chat

```ts
type SourceDto = { documentId: number; documentName: string; pageNumber: number | null; snippet: string };
type AskRequest = { documentIds: number[]; question: string; conversationId?: number | null };
type AskResponse = { conversationId: number; messageId: number; answer: string; sources: SourceDto[] };
type ConversationDto = {
  id: number; title: string; createdAt: string; updatedAt: string;
  messageCount: number; documentIds: number[];
};
type MessageDto = {
  id: number; role: "User" | "Assistant"; content: string; createdAt: string; sources: SourceDto[];
};
```

| Method | Path | Notes | Response |
|---|---|---|---|
| POST | /api/chat/ask | `conversationId` omitted/null starts a new conversation | 200 `AskResponse` |
| GET | /api/chat/conversations?search=term | newest activity first, search matches title | 200 `ConversationDto[]` |
| GET | /api/chat/{id}/messages | oldest first | 200 `MessageDto[]` |
| DELETE | /api/chat/{id} | | 204 |

`question` max 2000 chars, `documentIds` must contain 1 to 10 ids, all owned by the caller and Ready.

## Dashboard

```ts
type DashboardStats = {
  documentCount: number;
  readyDocumentCount: number;
  totalChunks: number;
  totalStorageBytes: number;
  conversationCount: number;
  questionCount: number;
  documentsByType: { pdf: number; docx: number; txt: number };
  recentDocuments: DocumentDto[];        // up to 5
  recentConversations: ConversationDto[]; // up to 5
};
```

| Method | Path | Response |
|---|---|---|
| GET | /api/dashboard/stats | 200 `DashboardStats` |

## Dev ports

- API: `http://localhost:5080`
- Client (Vite): `http://localhost:5173`, with `/api` proxied to the API.
