import { useCallback, useMemo, useRef, useState } from "react";
import { usePanelRef } from "react-resizable-panels";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { AddAccountDialog, AuthView } from "@/features/auth";
import { ALL_FOLDERS } from "../constants/folders";
import { useMailShortcuts } from "../hooks/useMailShortcuts";
import { useMailWorkspace } from "../hooks/useMailWorkspace";
import { ComposeDialog } from "./compose/ComposeDialog";
import { MailListPane } from "./list/MailListPane";
import { MailReaderPane } from "./reader/MailReaderPane";
import { MailSidebar } from "./sidebar/MailSidebar";

export function MailWorkspace() {
  const {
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
  } = useMailWorkspace();

  const searchInputRef = useRef<HTMLInputElement>(null);
  const sidebarPanelRef = usePanelRef();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const handleToggleSidebar = useCallback(() => {
    const panel = sidebarPanelRef.current;
    if (!panel) {
      return;
    }
    if (panel.isCollapsed()) {
      panel.expand();
    } else {
      panel.collapse();
    }
  }, [sidebarPanelRef]);

  const activeViewTitle = useMemo(() => {
    if (activeLabelId) {
      return (
        labels.find((label) => label.id === activeLabelId)?.name ?? "Label"
      );
    }
    return (
      ALL_FOLDERS.find((folder) => folder.id === activeFolder)?.label ?? "Inbox"
    );
  }, [activeFolder, activeLabelId, labels]);

  const selectedIndex = useMemo(
    () => visibleThreads.findIndex((t) => t.id === selectedThreadId),
    [visibleThreads, selectedThreadId],
  );

  const canNavigatePrev = selectedIndex > 0;
  const canNavigateNext =
    selectedIndex !== -1 && selectedIndex < visibleThreads.length - 1;

  useMailShortcuts({
    selectedThreadId,
    searchInputRef,
    isComposeOpen: !activeAccount || composeOpen || addAccountOpen,
    hasSearchQuery: searchQuery.length > 0,
    onNavigate: navigateThread,
    onOpenCompose: () => setComposeOpen(true),
    onCloseCompose: () => {
      setComposeOpen(false);
      setAddAccountOpen(false);
    },
    onClearSearch: () => setSearchQuery(""),
    onArchive: (threadId) => moveToFolder(threadId, "archive"),
    onToggleStar: toggleStar,
    onToggleRead: toggleRead,
  });

  if (isBootstrapping) {
    return (
      <main className="flex h-screen w-screen items-center justify-center bg-background text-[13px] text-muted-foreground">
        Loading workspace...
      </main>
    );
  }

  if (!activeAccount) {
    return (
      <AuthView
        presets={presets}
        isSubmitting={isSigningIn}
        errorMessage={authError}
        onSignIn={signInAccount}
        onDemoSignIn={signInDemo}
      />
    );
  }

  return (
    <main className="h-screen w-screen overflow-hidden bg-background text-foreground">
      <ResizablePanelGroup orientation="horizontal" className="h-full w-full">
        <ResizablePanel
          id="mail-sidebar"
          panelRef={sidebarPanelRef}
          collapsible
          collapsedSize="56px"
          defaultSize="220px"
          minSize="180px"
          maxSize="280px"
          onResize={(size) => setIsSidebarCollapsed(size.inPixels <= 72)}
          className="min-w-0"
        >
          <MailSidebar
            accounts={accounts}
            activeAccount={activeAccount}
            labels={labels}
            activeFolder={activeFolder}
            activeLabelId={activeLabelId}
            folderCounts={folderCounts}
            labelCounts={labelCounts}
            collapsed={isSidebarCollapsed}
            onSelectAccount={(id) => void selectAccount(id)}
            onOpenAddAccount={() => {
              setAuthError(null);
              setAddAccountOpen(true);
            }}
            onSignOut={(id) => void signOutAccount(id)}
            onSelectFolder={selectFolder}
            onSelectLabel={selectLabel}
            onCreateLabel={createLabel}
            onOpenCompose={() => setComposeOpen(true)}
            onToggleCollapse={handleToggleSidebar}
          />
        </ResizablePanel>

        <ResizableHandle className="bg-border transition-colors hover:bg-primary/40" />

        <ResizablePanel
          id="mail-list"
          defaultSize="340px"
          minSize="270px"
          maxSize="460px"
          className="min-w-0"
        >
          <MailListPane
            title={activeViewTitle}
            threads={visibleThreads}
            labels={labels}
            filter={filter}
            searchQuery={searchQuery}
            selectedThreadId={selectedThreadId}
            searchInputRef={searchInputRef}
            isSyncing={isSyncing}
            syncMessage={syncMessage}
            onSync={() => void syncActiveAccount()}
            onFilterChange={setFilter}
            onSearchChange={setSearchQuery}
            onSelectThread={selectThread}
            onToggleStar={toggleStar}
            onClearFilters={clearFilters}
          />
        </ResizablePanel>

        <ResizableHandle className="bg-border transition-colors hover:bg-primary/40" />

        <ResizablePanel id="mail-reader" minSize="380px" className="min-w-0">
          <MailReaderPane
            thread={selectedThread}
            labels={labels}
            activeAccountEmail={activeAccount.email}
            folderTitle={activeViewTitle}
            canNavigatePrev={canNavigatePrev}
            canNavigateNext={canNavigateNext}
            onNavigate={navigateThread}
            onToggleStar={toggleStar}
            onToggleRead={toggleRead}
            onMoveToFolder={moveToFolder}
            onDeletePermanently={deleteThreadPermanently}
            onToggleLabel={toggleThreadLabel}
            onSendReply={(threadId, body, mode) =>
              void sendReply(threadId, body, mode)
            }
          />
        </ResizablePanel>
      </ResizablePanelGroup>

      <ComposeDialog
        key={activeAccount.id}
        open={composeOpen}
        accounts={accounts}
        activeAccount={activeAccount}
        onOpenChange={setComposeOpen}
        onSend={(payload) => void sendNewEmail(payload)}
        onSaveDraft={(payload) => void saveDraft(payload)}
      />

      <AddAccountDialog
        open={addAccountOpen}
        presets={presets}
        isSubmitting={isSigningIn}
        errorMessage={authError}
        onOpenChange={(open) => {
          setAddAccountOpen(open);
          if (!open) setAuthError(null);
        }}
        onSignIn={signInAccount}
      />
    </main>
  );
}
