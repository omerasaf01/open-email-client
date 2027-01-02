import { invoke } from "@tauri-apps/api/core";
import type {
  ProviderPreset,
  SignInFormValues,
  SignInResult,
} from "@/features/auth/types/auth.types";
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
import type { MailService } from "./mail.service";

function extractErrorMessage(err: unknown): string {
  if (typeof err === "string") {
    return err;
  }
  if (err && typeof err === "object" && "message" in err) {
    const message = (err as { message?: unknown }).message;
    if (typeof message === "string") {
      return message;
    }
  }
  return "An unexpected error occurred.";
}

async function callCommand<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (err) {
    throw new Error(extractErrorMessage(err));
  }
}

export const tauriMailService: MailService = {
  getProviderPresets: () => callCommand<ProviderPreset[]>("get_provider_presets_cmd"),
  listAccounts: () => callCommand<Account[]>("list_accounts"),
  signInAccount: (values: SignInFormValues) =>
    callCommand<SignInResult>("sign_in_account", { request: values }),
  signInDemo: () => callCommand<WorkspaceSnapshot>("sign_in_demo"),
  signOutAccount: (accountId: string) =>
    callCommand<void>("sign_out_account", { accountId }),
  getWorkspaceSnapshot: (accountId: string) =>
    callCommand<WorkspaceSnapshot>("get_workspace_snapshot", { accountId }),
  syncAccount: (accountId: string) =>
    callCommand<SyncResult>("sync_account", { accountId }),
  markThreadRead: (accountId: string, threadId: string, isUnread: boolean) =>
    callCommand<void>("mark_thread_read", { accountId, threadId, isUnread }),
  toggleThreadStar: (accountId: string, threadId: string) =>
    callCommand<boolean>("toggle_thread_star", { accountId, threadId }),
  moveThreadFolder: (
    accountId: string,
    threadId: string,
    targetFolder: Exclude<FolderId, "starred">,
  ) =>
    callCommand<void>("move_thread_folder", {
      accountId,
      threadId,
      targetFolder,
    }),
  snoozeThread: (
    accountId: string,
    threadId: string,
    snoozedUntilLabel: string,
    snoozedUntilAt?: string,
  ) =>
    callCommand<void>("snooze_thread", {
      accountId,
      threadId,
      snoozedUntilLabel,
      snoozedUntilAt,
    }),
  deleteThreadPermanently: (accountId: string, threadId: string) =>
    callCommand<void>("delete_thread_permanently", { accountId, threadId }),
  toggleThreadLabel: (accountId: string, threadId: string, labelId: string) =>
    callCommand<string[]>("toggle_thread_label", {
      accountId,
      threadId,
      labelId,
    }),
  createLabel: (accountId: string, name: string, color: LabelColor) =>
    callCommand<MailLabel>("create_label", {
      request: { accountId, name, color },
    }),
  deleteLabel: (accountId: string, labelId: string) =>
    callCommand<void>("delete_label", { accountId, labelId }),
  sendMessage: (payload: ComposePayload) =>
    callCommand<MailThread>("send_message", {
      request: {
        accountId: payload.accountId,
        to: payload.to,
        cc: payload.cc,
        subject: payload.subject,
        body: payload.body,
        attachments: payload.attachments.map((att) => ({
          name: att.name,
          sizeBytes: att.sizeBytes,
          mimeType: att.mimeType,
        })),
      },
    }),
  replyToThread: (
    accountId: string,
    threadId: string,
    body: string,
    mode: ReplyMode,
  ) =>
    callCommand<MailThread>("reply_to_thread", {
      request: { accountId, threadId, body, mode },
    }),
  saveDraft: (payload: ComposePayload) =>
    callCommand<MailThread>("save_draft", {
      request: {
        accountId: payload.accountId,
        to: payload.to,
        cc: payload.cc,
        subject: payload.subject,
        body: payload.body,
        attachments: payload.attachments.map((att) => ({
          name: att.name,
          sizeBytes: att.sizeBytes,
          mimeType: att.mimeType,
        })),
      },
    }),
};
