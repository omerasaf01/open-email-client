export type FolderId =
  | "inbox"
  | "starred"
  | "snoozed"
  | "sent"
  | "drafts"
  | "archive"
  | "trash";

export type MailFilter = "all" | "unread";

export type ReplyMode = "reply" | "replyAll" | "forward";

export type LabelColor =
  | "indigo"
  | "emerald"
  | "amber"
  | "rose"
  | "sky"
  | "violet";

export type AccountKind = "live" | "demo";

export interface Account {
  id: string;
  name: string;
  email: string;
  provider: string;
  kind: AccountKind;
  imapHost?: string | null;
  imapPort?: number | null;
  smtpHost?: string | null;
  smtpPort?: number | null;
  avatarColor: string;
  storageUsedGb: number;
  storageLimitGb: number;
}

export interface MailLabel {
  id: string;
  name: string;
  color: LabelColor;
}

export interface Participant {
  name: string;
  email: string;
}

export interface Attachment {
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
}

export interface MailMessage {
  id: string;
  sender: Participant;
  to: Participant[];
  cc?: Participant[] | null;
  sentAt: string;
  body: string;
  attachments: Attachment[];
}

export interface MailThread {
  id: string;
  accountId: string;
  folder: Exclude<FolderId, "starred">;
  subject: string;
  snippet: string;
  isUnread: boolean;
  isStarred: boolean;
  labelIds: string[];
  updatedAt: string;
  snoozedUntilLabel?: string | null;
  messages: MailMessage[];
}

export interface ComposePayload {
  accountId: string;
  to: string;
  cc?: string;
  subject: string;
  body: string;
  attachments: Attachment[];
}

export interface FolderDefinition {
  id: FolderId;
  label: string;
}

export type FolderCounts = Record<FolderId, number>;

export interface MailShortcutHint {
  keys: string[];
  description: string;
}

export interface WorkspaceSnapshot {
  account: Account;
  accounts: Account[];
  labels: MailLabel[];
  threads: MailThread[];
  folderCounts: FolderCounts;
  labelCounts: Record<string, number>;
}

export interface SyncResult {
  syncedCount: number;
  syncedAt: string;
  message: string;
}
