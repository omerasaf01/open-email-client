import type {
  ProviderPreset,
  SignInFormValues,
  SignInResult,
} from "@/features/auth/types/auth.types";
import { MOCK_LABELS, MOCK_THREADS } from "../data/mock-mail.data";
import type {
  Account,
  ComposePayload,
  FolderCounts,
  FolderId,
  LabelColor,
  MailLabel,
  MailMessage,
  MailThread,
  ReplyMode,
  SyncResult,
  WorkspaceSnapshot,
} from "../types/mail.types";
import type { MailService } from "./mail.service";

const BROWSER_PRESETS: ProviderPreset[] = [
  {
    id: "fastmail",
    name: "Fastmail",
    imapHost: "imap.fastmail.com",
    imapPort: 993,
    smtpHost: "smtp.fastmail.com",
    smtpPort: 465,
    allowsLocalhost: false,
    helperNote: "Use an app password generated from Settings → Privacy & Security.",
  },
  {
    id: "gmail",
    name: "Gmail",
    imapHost: "imap.gmail.com",
    imapPort: 993,
    smtpHost: "smtp.gmail.com",
    smtpPort: 465,
    allowsLocalhost: false,
    helperNote: "Enable IMAP and sign in with a 16-character Google App Password.",
  },
  {
    id: "outlook",
    name: "Outlook / 365",
    imapHost: "outlook.office365.com",
    imapPort: 993,
    smtpHost: "smtp.office365.com",
    smtpPort: 587,
    allowsLocalhost: false,
    helperNote: "Uses IMAP over TLS (993) and SMTP STARTTLS (587).",
  },
  {
    id: "icloud",
    name: "iCloud Mail",
    imapHost: "imap.mail.me.com",
    imapPort: 993,
    smtpHost: "smtp.mail.me.com",
    smtpPort: 587,
    allowsLocalhost: false,
    helperNote: "Generate an app-specific password at appleid.apple.com.",
  },
  {
    id: "proton-bridge",
    name: "Proton Bridge",
    imapHost: "127.0.0.1",
    imapPort: 1143,
    smtpHost: "127.0.0.1",
    smtpPort: 1025,
    allowsLocalhost: true,
    helperNote: "Requires Proton Mail Bridge running locally with its bridge password.",
  },
  {
    id: "custom",
    name: "Custom IMAP/SMTP",
    imapHost: "",
    imapPort: 993,
    smtpHost: "",
    smtpPort: 465,
    allowsLocalhost: false,
    helperNote: "Enter your provider's TLS IMAP and SMTP server details.",
  },
];

let accountsState: Account[] = [];
let labelsByAccount: Record<string, MailLabel[]> = {};
let threadsState: MailThread[] = [];

function computeCounts(accountId: string): {
  folderCounts: FolderCounts;
  labelCounts: Record<string, number>;
} {
  const accThreads = threadsState.filter((t) => t.accountId === accountId);
  const accLabels = labelsByAccount[accountId] ?? [];
  const folderCounts: FolderCounts = {
    inbox: 0,
    starred: 0,
    snoozed: 0,
    sent: 0,
    drafts: 0,
    archive: 0,
    trash: 0,
  };
  const labelCounts: Record<string, number> = {};
  for (const label of accLabels) {
    labelCounts[label.id] = 0;
  }

  for (const t of accThreads) {
    if (t.folder === "inbox" && t.isUnread) folderCounts.inbox += 1;
    if (t.isStarred && t.folder !== "trash") folderCounts.starred += 1;
    if (t.folder === "snoozed") folderCounts.snoozed += 1;
    if (t.folder === "drafts") folderCounts.drafts += 1;
    if (t.folder !== "trash") {
      for (const lbl of t.labelIds) {
        labelCounts[lbl] = (labelCounts[lbl] ?? 0) + 1;
      }
    }
  }
  return { folderCounts, labelCounts };
}

function buildSnapshot(accountId: string): WorkspaceSnapshot {
  const account = accountsState.find((a) => a.id === accountId);
  if (!account) {
    throw new Error("Account was not found.");
  }
  const { folderCounts, labelCounts } = computeCounts(accountId);
  return {
    account,
    accounts: [...accountsState],
    labels: [...(labelsByAccount[accountId] ?? [])],
    threads: threadsState
      .filter((t) => t.accountId === accountId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    folderCounts,
    labelCounts,
  };
}

function parseRecipients(raw: string): { name: string; email: string }[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((email) => ({ name: email.split("@")[0] ?? email, email }));
}

export const browserMailService: MailService = {
  async getProviderPresets() {
    return BROWSER_PRESETS;
  },

  async listAccounts() {
    return [...accountsState];
  },

  async signInAccount(values: SignInFormValues): Promise<SignInResult> {
    if (!values.email.includes("@") || !values.password.trim()) {
      throw new Error("Enter a valid email address and app password.");
    }
    if (!values.imapHost.trim() || !values.smtpHost.trim()) {
      throw new Error("IMAP and SMTP server hosts are required.");
    }

    // Browser preview cannot open raw TCP/TLS sockets; instruct user when not running in Tauri.
    throw new Error(
      "Direct IMAP/SMTP TLS connections run in the Tauri desktop runtime. Use 'Continue with Demo Workspace' to preview in the browser.",
    );
  },

  async signInDemo(): Promise<WorkspaceSnapshot> {
    let demo = accountsState.find((acc) => acc.kind === "demo");
    if (!demo) {
      demo = {
        id: "acc-work",
        name: "Omer Asaf",
        email: "omer@openmail.dev",
        provider: "Demo Workspace",
        kind: "demo",
        avatarColor: "bg-primary text-primary-foreground",
        storageUsedGb: 4.2,
        storageLimitGb: 30,
      };
      accountsState = [...accountsState, demo];
      labelsByAccount[demo.id] = MOCK_LABELS.map((l) => ({ ...l }));
      threadsState = [
        ...threadsState,
        ...MOCK_THREADS.filter((t) => t.accountId === "acc-work").map((t) => ({
          ...t,
          messages: t.messages.map((m) => ({ ...m })),
        })),
      ];
    }
    return buildSnapshot(demo.id);
  },

  async signOutAccount(accountId: string) {
    accountsState = accountsState.filter((a) => a.id !== accountId);
    delete labelsByAccount[accountId];
    threadsState = threadsState.filter((t) => t.accountId !== accountId);
  },

  async getWorkspaceSnapshot(accountId: string) {
    return buildSnapshot(accountId);
  },

  async syncAccount(): Promise<SyncResult> {
    return {
      syncedCount: 0,
      syncedAt: new Date().toISOString(),
      message: "Demo workspace is up to date.",
    };
  },

  async markThreadRead(accountId: string, threadId: string, isUnread: boolean) {
    threadsState = threadsState.map((t) =>
      t.accountId === accountId && t.id === threadId ? { ...t, isUnread } : t,
    );
  },

  async toggleThreadStar(accountId: string, threadId: string) {
    let next = false;
    threadsState = threadsState.map((t) => {
      if (t.accountId === accountId && t.id === threadId) {
        next = !t.isStarred;
        return { ...t, isStarred: next };
      }
      return t;
    });
    return next;
  },

  async moveThreadFolder(
    accountId: string,
    threadId: string,
    targetFolder: Exclude<FolderId, "starred">,
  ) {
    threadsState = threadsState.map((t) =>
      t.accountId === accountId && t.id === threadId
        ? { ...t, folder: targetFolder, snoozedUntilLabel: null }
        : t,
    );
  },

  async snoozeThread(
    accountId: string,
    threadId: string,
    snoozedUntilLabel: string,
  ) {
    threadsState = threadsState.map((t) =>
      t.accountId === accountId && t.id === threadId
        ? { ...t, folder: "snoozed", snoozedUntilLabel }
        : t,
    );
  },

  async deleteThreadPermanently(accountId: string, threadId: string) {
    threadsState = threadsState.filter(
      (t) => !(t.accountId === accountId && t.id === threadId),
    );
  },

  async toggleThreadLabel(accountId: string, threadId: string, labelId: string) {
    let nextLabels: string[] = [];
    threadsState = threadsState.map((t) => {
      if (t.accountId === accountId && t.id === threadId) {
        nextLabels = t.labelIds.includes(labelId)
          ? t.labelIds.filter((id) => id !== labelId)
          : [...t.labelIds, labelId];
        return { ...t, labelIds: nextLabels };
      }
      return t;
    });
    return nextLabels;
  },

  async createLabel(accountId: string, name: string, color: LabelColor) {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error("Label name is required.");
    }
    const existing = labelsByAccount[accountId] ?? [];
    if (existing.some((l) => l.name.toLowerCase() === trimmed.toLowerCase())) {
      throw new Error("A label with that name already exists.");
    }
    const created: MailLabel = {
      id: `lbl-${Date.now()}`,
      name: trimmed,
      color,
    };
    labelsByAccount[accountId] = [...existing, created];
    return created;
  },

  async deleteLabel(accountId: string, labelId: string) {
    labelsByAccount[accountId] = (labelsByAccount[accountId] ?? []).filter(
      (l) => l.id !== labelId,
    );
    threadsState = threadsState.map((t) =>
      t.accountId === accountId
        ? { ...t, labelIds: t.labelIds.filter((id) => id !== labelId) }
        : t,
    );
  },

  async sendMessage(payload: ComposePayload) {
    const account = accountsState.find((a) => a.id === payload.accountId);
    if (!account) throw new Error("Account not found.");
    const now = new Date().toISOString();
    const created: MailThread = {
      id: `thr-${Date.now()}`,
      accountId: account.id,
      folder: "sent",
      subject: payload.subject.trim() || "(No subject)",
      snippet: payload.body.replace(/\s+/g, " ").trim().slice(0, 140),
      isUnread: false,
      isStarred: false,
      labelIds: [],
      updatedAt: now,
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: { name: account.name, email: account.email },
          to: parseRecipients(payload.to),
          cc: payload.cc ? parseRecipients(payload.cc) : undefined,
          sentAt: now,
          body: payload.body,
          attachments: payload.attachments,
        },
      ],
    };
    threadsState = [created, ...threadsState];
    return created;
  },

  async replyToThread(
    accountId: string,
    threadId: string,
    body: string,
    mode: ReplyMode,
  ) {
    const account = accountsState.find((a) => a.id === accountId);
    const thread = threadsState.find(
      (t) => t.accountId === accountId && t.id === threadId,
    );
    if (!account || !thread) throw new Error("Conversation not found.");

    const now = new Date().toISOString();
    const target =
      [...thread.messages]
        .reverse()
        .find((m) => m.sender.email !== account.email) ??
      thread.messages[thread.messages.length - 1];

    const newMsg: MailMessage = {
      id: `msg-${Date.now()}`,
      sender: { name: account.name, email: account.email },
      to:
        mode === "forward"
          ? [{ name: "Forwarded", email: account.email }]
          : [target.sender],
      cc:
        mode === "replyAll"
          ? [
              ...target.to.filter((p) => p.email !== account.email),
              ...(target.cc ?? []),
            ]
          : undefined,
      sentAt: now,
      body: body.trim(),
      attachments: [],
    };

    const updated: MailThread = {
      ...thread,
      isUnread: false,
      updatedAt: now,
      snippet: body.replace(/\s+/g, " ").trim().slice(0, 140),
      messages: [...thread.messages, newMsg],
    };

    threadsState = threadsState.map((t) => (t.id === threadId ? updated : t));
    return updated;
  },

  async saveDraft(payload: ComposePayload) {
    const account = accountsState.find((a) => a.id === payload.accountId);
    if (!account) throw new Error("Account not found.");
    const now = new Date().toISOString();
    const toList = parseRecipients(payload.to);
    const created: MailThread = {
      id: `thr-${Date.now()}`,
      accountId: account.id,
      folder: "drafts",
      subject: payload.subject.trim() || "(No subject)",
      snippet: payload.body.replace(/\s+/g, " ").trim().slice(0, 140),
      isUnread: false,
      isStarred: false,
      labelIds: [],
      updatedAt: now,
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: { name: account.name, email: account.email },
          to:
            toList.length > 0
              ? toList
              : [{ name: "Draft Recipient", email: "draft@openmail.dev" }],
          cc: payload.cc ? parseRecipients(payload.cc) : undefined,
          sentAt: now,
          body: payload.body,
          attachments: payload.attachments,
        },
      ],
    };
    threadsState = [created, ...threadsState];
    return created;
  },
};
