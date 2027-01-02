import { useCallback, useEffect, useMemo, useState } from "react";
import type { ProviderPreset, SignInFormValues } from "@/features/auth/types/auth.types";
import { mailService } from "../services/mail.service";
import type {
  Account,
  ComposePayload,
  FolderCounts,
  FolderId,
  LabelColor,
  MailFilter,
  MailLabel,
  MailThread,
  ReplyMode,
  WorkspaceSnapshot,
} from "../types/mail.types";

function matchesSearchQuery(thread: MailThread, query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return true;
  }

  if (thread.subject.toLowerCase().includes(normalized)) {
    return true;
  }

  return thread.messages.some(
    (msg) =>
      msg.sender.name.toLowerCase().includes(normalized) ||
      msg.sender.email.toLowerCase().includes(normalized) ||
      msg.body.toLowerCase().includes(normalized),
  );
}

function threadBelongsToFolder(thread: MailThread, folder: FolderId): boolean {
  if (folder === "starred") {
    return thread.isStarred && thread.folder !== "trash";
  }
  return thread.folder === folder;
}

export function useMailWorkspace() {
  const [presets, setPresets] = useState<ProviderPreset[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [labels, setLabels] = useState<MailLabel[]>([]);
  const [threads, setThreads] = useState<MailThread[]>([]);
  const [activeAccountId, setActiveAccountId] = useState<string>("");
  const [activeFolder, setActiveFolder] = useState<FolderId>("inbox");
  const [activeLabelId, setActiveLabelId] = useState<string | null>(null);
  const [filter, setFilter] = useState<MailFilter>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [addAccountOpen, setAddAccountOpen] = useState(false);

  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const applySnapshot = useCallback((snapshot: WorkspaceSnapshot) => {
    setAccounts(snapshot.accounts);
    setActiveAccountId(snapshot.account.id);
    setLabels(snapshot.labels);
    setThreads(snapshot.threads);
    setActiveLabelId(null);
    setActiveFolder("inbox");
    const firstInbox = snapshot.threads.find(
      (t) => t.accountId === snapshot.account.id && t.folder === "inbox",
    );
    setSelectedThreadId(firstInbox?.id ?? null);
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const [loadedPresets, loadedAccounts] = await Promise.all([
          mailService.getProviderPresets(),
          mailService.listAccounts(),
        ]);
        if (!active) return;

        setPresets(loadedPresets);
        setAccounts(loadedAccounts);

        if (loadedAccounts.length > 0) {
          const snapshot = await mailService.getWorkspaceSnapshot(
            loadedAccounts[0].id,
          );
          if (active) {
            applySnapshot(snapshot);
          }
        }
      } catch (err) {
        if (active) {
          setAuthError(
            err instanceof Error ? err.message : "Failed to initialize workspace.",
          );
        }
      } finally {
        if (active) {
          setIsBootstrapping(false);
        }
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [applySnapshot]);

  const activeAccount = useMemo(
    () => accounts.find((acc) => acc.id === activeAccountId) ?? accounts[0] ?? null,
    [accounts, activeAccountId],
  );

  const accountThreads = useMemo(
    () =>
      activeAccount
        ? threads.filter((thread) => thread.accountId === activeAccount.id)
        : [],
    [threads, activeAccount],
  );

  const folderCounts = useMemo<FolderCounts>(() => {
    const counts: FolderCounts = {
      inbox: 0,
      starred: 0,
      snoozed: 0,
      sent: 0,
      drafts: 0,
      archive: 0,
      trash: 0,
    };

    for (const thread of accountThreads) {
      if (thread.folder === "inbox" && thread.isUnread) {
        counts.inbox += 1;
      }
      if (thread.isStarred && thread.folder !== "trash") {
        counts.starred += 1;
      }
      if (thread.folder === "snoozed") {
        counts.snoozed += 1;
      }
      if (thread.folder === "drafts") {
        counts.drafts += 1;
      }
    }

    return counts;
  }, [accountThreads]);

  const labelCounts = useMemo<Record<string, number>>(() => {
    const counts: Record<string, number> = {};
    for (const label of labels) {
      counts[label.id] = 0;
    }
    for (const thread of accountThreads) {
      if (thread.folder === "trash") {
        continue;
      }
      for (const labelId of thread.labelIds) {
        counts[labelId] = (counts[labelId] ?? 0) + 1;
      }
    }
    return counts;
  }, [accountThreads, labels]);

  const visibleThreads = useMemo(() => {
    return accountThreads
      .filter((thread) => {
        if (activeLabelId) {
          if (
            thread.folder === "trash" ||
            !thread.labelIds.includes(activeLabelId)
          ) {
            return false;
          }
        } else if (!threadBelongsToFolder(thread, activeFolder)) {
          return false;
        }

        if (filter === "unread" && !thread.isUnread) {
          return false;
        }

        return matchesSearchQuery(thread, searchQuery);
      })
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
  }, [accountThreads, activeFolder, activeLabelId, filter, searchQuery]);

  const selectedThread = useMemo(
    () => visibleThreads.find((t) => t.id === selectedThreadId) ?? null,
    [visibleThreads, selectedThreadId],
  );

  const signInAccount = useCallback(
    async (values: SignInFormValues) => {
      setIsSigningIn(true);
      setAuthError(null);
      try {
        const result = await mailService.signInAccount(values);
        applySnapshot(result.snapshot);
        setAddAccountOpen(false);
        if (result.syncNote) {
          setSyncMessage(result.syncNote);
        }
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : "Could not sign in.",
        );
      } finally {
        setIsSigningIn(false);
      }
    },
    [applySnapshot],
  );

  const signInDemo = useCallback(async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const snapshot = await mailService.signInDemo();
      applySnapshot(snapshot);
      setAddAccountOpen(false);
      setSyncMessage(null);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Could not open demo workspace.",
      );
    } finally {
      setIsSigningIn(false);
    }
  }, [applySnapshot]);

  const signOutAccount = useCallback(
    async (accountId: string) => {
      await mailService.signOutAccount(accountId);
      const remaining = await mailService.listAccounts();
      setAccounts(remaining);

      if (remaining.length === 0) {
        setActiveAccountId("");
        setLabels([]);
        setThreads([]);
        setSelectedThreadId(null);
        setAuthError(null);
        setSyncMessage(null);
        return;
      }

      const nextAccountId =
        accountId === activeAccountId ? remaining[0].id : activeAccountId;
      const snapshot = await mailService.getWorkspaceSnapshot(nextAccountId);
      applySnapshot(snapshot);
    },
    [activeAccountId, applySnapshot],
  );

  const selectAccount = useCallback(
    async (accountId: string) => {
      const snapshot = await mailService.getWorkspaceSnapshot(accountId);
      applySnapshot(snapshot);
      setSyncMessage(null);
    },
    [applySnapshot],
  );

  const syncActiveAccount = useCallback(async () => {
    if (!activeAccount || isSyncing) return;
    setIsSyncing(true);
    try {
      const result = await mailService.syncAccount(activeAccount.id);
      const snapshot = await mailService.getWorkspaceSnapshot(activeAccount.id);
      setAccounts(snapshot.accounts);
      setLabels(snapshot.labels);
      setThreads(snapshot.threads);
      setSyncMessage(result.message);
    } catch (err) {
      setSyncMessage(
        err instanceof Error ? err.message : "Synchronization failed.",
      );
    } finally {
      setIsSyncing(false);
    }
  }, [activeAccount, isSyncing]);

  const selectFolder = useCallback(
    (folder: FolderId) => {
      setActiveLabelId(null);
      setActiveFolder(folder);
      const next = accountThreads.find((t) => threadBelongsToFolder(t, folder));
      setSelectedThreadId(next?.id ?? null);
    },
    [accountThreads],
  );

  const selectLabel = useCallback(
    (labelId: string) => {
      setActiveLabelId(labelId);
      const next = accountThreads.find(
        (t) => t.folder !== "trash" && t.labelIds.includes(labelId),
      );
      setSelectedThreadId(next?.id ?? null);
    },
    [accountThreads],
  );

  const selectThread = useCallback(
    (threadId: string) => {
      setSelectedThreadId(threadId);
      const target = threads.find((t) => t.id === threadId);
      if (target?.isUnread && activeAccount) {
        setThreads((prev) =>
          prev.map((thread) =>
            thread.id === threadId ? { ...thread, isUnread: false } : thread,
          ),
        );
        void mailService.markThreadRead(activeAccount.id, threadId, false);
      }
    },
    [activeAccount, threads],
  );

  const toggleStar = useCallback(
    (threadId: string) => {
      if (!activeAccount) return;
      setThreads((prev) =>
        prev.map((thread) =>
          thread.id === threadId
            ? { ...thread, isStarred: !thread.isStarred }
            : thread,
        ),
      );
      void mailService.toggleThreadStar(activeAccount.id, threadId);
    },
    [activeAccount],
  );

  const toggleRead = useCallback(
    (threadId: string) => {
      if (!activeAccount) return;
      const target = threads.find((t) => t.id === threadId);
      if (!target) return;
      const nextUnread = !target.isUnread;
      setThreads((prev) =>
        prev.map((thread) =>
          thread.id === threadId ? { ...thread, isUnread: nextUnread } : thread,
        ),
      );
      void mailService.markThreadRead(activeAccount.id, threadId, nextUnread);
    },
    [activeAccount, threads],
  );

  const moveToFolder = useCallback(
    (
      threadId: string,
      targetFolder: Exclude<FolderId, "starred">,
      snoozedUntilLabel?: string,
    ) => {
      if (!activeAccount) return;

      const currentIndex = visibleThreads.findIndex((t) => t.id === threadId);
      const fallbackThread =
        visibleThreads[currentIndex + 1] ??
        visibleThreads[currentIndex - 1] ??
        null;

      setThreads((prev) =>
        prev.map((thread) =>
          thread.id === threadId
            ? {
                ...thread,
                folder: targetFolder,
                snoozedUntilLabel:
                  targetFolder === "snoozed" ? snoozedUntilLabel ?? null : null,
              }
            : thread,
        ),
      );

      if (selectedThreadId === threadId) {
        setSelectedThreadId(fallbackThread?.id ?? null);
      }

      if (targetFolder === "snoozed" && snoozedUntilLabel) {
        void mailService.snoozeThread(
          activeAccount.id,
          threadId,
          snoozedUntilLabel,
        );
      } else {
        void mailService.moveThreadFolder(
          activeAccount.id,
          threadId,
          targetFolder,
        );
      }
    },
    [activeAccount, selectedThreadId, visibleThreads],
  );

  const deleteThreadPermanently = useCallback(
    (threadId: string) => {
      if (!activeAccount) return;

      const currentIndex = visibleThreads.findIndex((t) => t.id === threadId);
      const fallbackThread =
        visibleThreads[currentIndex + 1] ??
        visibleThreads[currentIndex - 1] ??
        null;

      setThreads((prev) => prev.filter((t) => t.id !== threadId));
      if (selectedThreadId === threadId) {
        setSelectedThreadId(fallbackThread?.id ?? null);
      }
      void mailService.deleteThreadPermanently(activeAccount.id, threadId);
    },
    [activeAccount, selectedThreadId, visibleThreads],
  );

  const toggleThreadLabel = useCallback(
    (threadId: string, labelId: string) => {
      if (!activeAccount) return;
      setThreads((prev) =>
        prev.map((thread) => {
          if (thread.id !== threadId) {
            return thread;
          }
          const exists = thread.labelIds.includes(labelId);
          return {
            ...thread,
            labelIds: exists
              ? thread.labelIds.filter((id) => id !== labelId)
              : [...thread.labelIds, labelId],
          };
        }),
      );
      void mailService.toggleThreadLabel(activeAccount.id, threadId, labelId);
    },
    [activeAccount],
  );

  const createLabel = useCallback(
    async (name: string, color: LabelColor) => {
      if (!activeAccount) return;
      const created = await mailService.createLabel(
        activeAccount.id,
        name,
        color,
      );
      setLabels((prev) => [...prev, created]);
    },
    [activeAccount],
  );

  const sendReply = useCallback(
    async (threadId: string, body: string, mode: ReplyMode) => {
      if (!activeAccount || !body.trim()) return;
      try {
        const updated = await mailService.replyToThread(
          activeAccount.id,
          threadId,
          body.trim(),
          mode,
        );
        setThreads((prev) =>
          prev.map((thread) => (thread.id === threadId ? updated : thread)),
        );
      } catch (err) {
        setSyncMessage(
          err instanceof Error ? err.message : "Failed to send reply.",
        );
      }
    },
    [activeAccount],
  );

  const sendNewEmail = useCallback(
    async (payload: ComposePayload) => {
      try {
        const created = await mailService.sendMessage(payload);
        setThreads((prev) => [created, ...prev]);
        if (activeFolder === "sent" && activeAccountId === payload.accountId) {
          setSelectedThreadId(created.id);
        }
      } catch (err) {
        setSyncMessage(
          err instanceof Error ? err.message : "Failed to send message.",
        );
      }
    },
    [activeAccountId, activeFolder],
  );

  const saveDraft = useCallback(
    async (payload: ComposePayload) => {
      try {
        const created = await mailService.saveDraft(payload);
        setThreads((prev) => [created, ...prev]);
        if (activeFolder === "drafts" && activeAccountId === payload.accountId) {
          setSelectedThreadId(created.id);
        }
      } catch (err) {
        setSyncMessage(
          err instanceof Error ? err.message : "Failed to save draft.",
        );
      }
    },
    [activeAccountId, activeFolder],
  );

  const navigateThread = useCallback(
    (direction: "prev" | "next") => {
      if (visibleThreads.length === 0) {
        return;
      }
      const currentIndex = visibleThreads.findIndex(
        (t) => t.id === selectedThreadId,
      );
      if (currentIndex === -1) {
        selectThread(visibleThreads[0].id);
        return;
      }
      const nextIndex =
        direction === "next"
          ? Math.min(visibleThreads.length - 1, currentIndex + 1)
          : Math.max(0, currentIndex - 1);
      selectThread(visibleThreads[nextIndex].id);
    },
    [selectedThreadId, selectThread, visibleThreads],
  );

  const clearFilters = useCallback(() => {
    setSearchQuery("");
    setFilter("all");
  }, []);

  return {
    presets,
    accounts,
    activeAccount,
    labels,
    activeFolder,
    activeLabelId,
    filter,
    searchQuery,
    visibleThreads,
    selectedThread,
    selectedThreadId,
    folderCounts,
    labelCounts,
    composeOpen,
    addAccountOpen,
    isBootstrapping,
    isSigningIn,
    authError,
    isSyncing,
    syncMessage,
    setFilter,
    setSearchQuery,
    setComposeOpen,
    setAddAccountOpen,
    setAuthError,
    signInAccount,
    signInDemo,
    signOutAccount,
    selectAccount,
    syncActiveAccount,
    selectFolder,
    selectLabel,
    selectThread,
    toggleStar,
    toggleRead,
    moveToFolder,
    deleteThreadPermanently,
    toggleThreadLabel,
    createLabel,
    sendReply,
    sendNewEmail,
    saveDraft,
    navigateThread,
    clearFilters,
  };
}
