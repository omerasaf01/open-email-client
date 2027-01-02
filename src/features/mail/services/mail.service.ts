import type { ProviderPreset, SignInFormValues, SignInResult } from "@/features/auth/types/auth.types";
import type {
  Account,
  ComposePayload,
  FolderId,
  LabelColor,
  MailLabel,
  MailThread,
  ReplyMode,
  SyncResult,
  WorkspaceSnapshot,
} from "../types/mail.types";
import { browserMailService } from "./browser-mail.service";
import { tauriMailService } from "./tauri-mail.service";

export interface MailService {
  getProviderPresets(): Promise<ProviderPreset[]>;
  listAccounts(): Promise<Account[]>;
  signInAccount(values: SignInFormValues): Promise<SignInResult>;
  signInDemo(): Promise<WorkspaceSnapshot>;
  signOutAccount(accountId: string): Promise<void>;
  getWorkspaceSnapshot(accountId: string): Promise<WorkspaceSnapshot>;
  syncAccount(accountId: string): Promise<SyncResult>;
  markThreadRead(
    accountId: string,
    threadId: string,
    isUnread: boolean,
  ): Promise<void>;
  toggleThreadStar(accountId: string, threadId: string): Promise<boolean>;
  moveThreadFolder(
    accountId: string,
    threadId: string,
    targetFolder: Exclude<FolderId, "starred">,
  ): Promise<void>;
  snoozeThread(
    accountId: string,
    threadId: string,
    snoozedUntilLabel: string,
    snoozedUntilAt?: string,
  ): Promise<void>;
  deleteThreadPermanently(accountId: string, threadId: string): Promise<void>;
  toggleThreadLabel(
    accountId: string,
    threadId: string,
    labelId: string,
  ): Promise<string[]>;
  createLabel(
    accountId: string,
    name: string,
    color: LabelColor,
  ): Promise<MailLabel>;
  deleteLabel(accountId: string, labelId: string): Promise<void>;
  sendMessage(payload: ComposePayload): Promise<MailThread>;
  replyToThread(
    accountId: string,
    threadId: string,
    body: string,
    mode: ReplyMode,
  ): Promise<MailThread>;
  saveDraft(payload: ComposePayload): Promise<MailThread>;
}

export function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    "__TAURI_INTERNALS__" in window
  );
}

export const mailService: MailService = isTauriRuntime()
  ? tauriMailService
  : browserMailService;
