// Mirrors docs/API_CONTRACT.md field for field. Change the contract first, then this file.

// ---- Errors ----
export type ProblemDetails = {
  title?: string;
  status?: number;
  detail?: string;
  errors?: Record<string, string[]>;
};

// ---- Auth ----
export type UserDto = { id: string; fullName: string; email: string };
export type AuthResponse = { token: string; expiresAt: string; user: UserDto };
export type RegisterRequest = { fullName: string; email: string; password: string };
export type LoginRequest = { email: string; password: string };

// ---- Documents ----
export type ProcessingStatus = "Pending" | "Processing" | "Ready" | "Failed";
export type FileType = "pdf" | "docx" | "txt";

export type DocumentDto = {
  id: number;
  fileName: string;
  fileType: FileType;
  sizeBytes: number;
  uploadedAt: string;
  processingStatus: ProcessingStatus;
  processingError: string | null;
  pageCount: number | null; // null for docx/txt
  chunkCount: number;
};

export type ChunkDto = { chunkIndex: number; pageNumber: number | null; content: string };
export type DocumentTextDto = { documentId: number; chunks: ChunkDto[] };

// ---- Chat ----
export type SourceDto = {
  documentId: number;
  documentName: string;
  pageNumber: number | null;
  snippet: string;
};

export type AskRequest = {
  documentIds: number[];
  question: string;
  conversationId?: number | null;
};

export type AskResponse = {
  conversationId: number;
  messageId: number;
  answer: string;
  sources: SourceDto[];
};

export type ConversationDto = {
  id: number;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  documentIds: number[];
};

export type MessageRole = "User" | "Assistant";

export type MessageDto = {
  id: number;
  role: MessageRole;
  content: string;
  createdAt: string;
  sources: SourceDto[];
};

// ---- Dashboard ----
export type DashboardStats = {
  documentCount: number;
  readyDocumentCount: number;
  totalChunks: number;
  totalStorageBytes: number;
  conversationCount: number;
  questionCount: number;
  documentsByType: { pdf: number; docx: number; txt: number };
  recentDocuments: DocumentDto[]; // up to 5
  recentConversations: ConversationDto[]; // up to 5
};
