import type {
  FolderDefinition,
  LabelColor,
  MailShortcutHint,
} from "../types/mail.types";

export const SYSTEM_FOLDERS: readonly FolderDefinition[] = [
  { id: "inbox", label: "Inbox" },
  { id: "starred", label: "Starred" },
  { id: "snoozed", label: "Snoozed" },
  { id: "sent", label: "Sent" },
  { id: "drafts", label: "Drafts" },
] as const;

export const SECONDARY_FOLDERS: readonly FolderDefinition[] = [
  { id: "archive", label: "Archive" },
  { id: "trash", label: "Trash" },
] as const;

export const ALL_FOLDERS: readonly FolderDefinition[] = [
  ...SYSTEM_FOLDERS,
  ...SECONDARY_FOLDERS,
];

interface LabelColorStyle {
  dot: string;
  pill: string;
}

/**
 * Explicit static Tailwind class mappings for label dots and pills
 * so Tailwind v4 statically detects every utility class.
 */
export const LABEL_COLOR_STYLES: Record<LabelColor, LabelColorStyle> = {
  indigo: {
    dot: "bg-indigo-500",
    pill: "bg-indigo-500/10 text-indigo-700 border-indigo-500/20 dark:text-indigo-300 dark:bg-indigo-500/15",
  },
  emerald: {
    dot: "bg-emerald-500",
    pill: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300 dark:bg-emerald-500/15",
  },
  amber: {
    dot: "bg-amber-500",
    pill: "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-300 dark:bg-amber-500/15",
  },
  rose: {
    dot: "bg-rose-500",
    pill: "bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-300 dark:bg-rose-500/15",
  },
  sky: {
    dot: "bg-sky-500",
    pill: "bg-sky-500/10 text-sky-700 border-sky-500/20 dark:text-sky-300 dark:bg-sky-500/15",
  },
  violet: {
    dot: "bg-violet-500",
    pill: "bg-violet-500/10 text-violet-700 border-violet-500/20 dark:text-violet-300 dark:bg-violet-500/15",
  },
};

export const SNOOZE_PRESETS: readonly { id: string; label: string; detail: string }[] = [
  { id: "later-today", label: "Later today", detail: "6:00 PM" },
  { id: "tomorrow", label: "Tomorrow morning", detail: "8:30 AM" },
  { id: "next-week", label: "Next Monday", detail: "9:00 AM" },
] as const;

export const MAIL_SHORTCUTS: readonly MailShortcutHint[] = [
  { keys: ["C"], description: "Compose new message" },
  { keys: ["/"], description: "Focus search" },
  { keys: ["J", "K"], description: "Next / previous thread" },
  { keys: ["E"], description: "Archive selected" },
  { keys: ["S"], description: "Toggle star" },
  { keys: ["U"], description: "Mark as unread" },
] as const;
