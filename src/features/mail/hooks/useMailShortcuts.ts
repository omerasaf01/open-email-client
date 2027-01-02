import { useEffect, type RefObject } from "react";

interface UseMailShortcutsOptions {
  selectedThreadId: string | null;
  searchInputRef: RefObject<HTMLInputElement | null>;
  isComposeOpen: boolean;
  hasSearchQuery: boolean;
  onNavigate: (direction: "prev" | "next") => void;
  onOpenCompose: () => void;
  onCloseCompose: () => void;
  onClearSearch: () => void;
  onArchive: (threadId: string) => void;
  onToggleStar: (threadId: string) => void;
  onToggleRead: (threadId: string) => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  return (
    tagName === "INPUT" ||
    tagName === "TEXTAREA" ||
    tagName === "SELECT" ||
    target.isContentEditable
  );
}

/**
 * Registers desktop keyboard shortcuts (`j`, `k`, `c`, `/`, `e`, `s`, `u`, `Escape`)
 * while respecting editable focus contexts and modifier keys.
 */
export function useMailShortcuts({
  selectedThreadId,
  searchInputRef,
  isComposeOpen,
  hasSearchQuery,
  onNavigate,
  onOpenCompose,
  onCloseCompose,
  onClearSearch,
  onArchive,
  onToggleStar,
  onToggleRead,
}: UseMailShortcutsOptions) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (event.key === "Escape") {
        if (isComposeOpen) {
          onCloseCompose();
          return;
        }
        if (document.activeElement === searchInputRef.current) {
          searchInputRef.current?.blur();
          if (hasSearchQuery) {
            onClearSearch();
          }
          return;
        }
      }

      if (isComposeOpen || isEditableElement(event.target)) {
        return;
      }

      switch (event.key.toLowerCase()) {
        case "j":
          event.preventDefault();
          onNavigate("next");
          break;
        case "k":
          event.preventDefault();
          onNavigate("prev");
          break;
        case "c":
          event.preventDefault();
          onOpenCompose();
          break;
        case "/":
          event.preventDefault();
          searchInputRef.current?.focus();
          break;
        case "e":
          if (selectedThreadId) {
            event.preventDefault();
            onArchive(selectedThreadId);
          }
          break;
        case "s":
          if (selectedThreadId) {
            event.preventDefault();
            onToggleStar(selectedThreadId);
          }
          break;
        case "u":
          if (selectedThreadId) {
            event.preventDefault();
            onToggleRead(selectedThreadId);
          }
          break;
        default:
          break;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    hasSearchQuery,
    isComposeOpen,
    onArchive,
    onClearSearch,
    onCloseCompose,
    onNavigate,
    onOpenCompose,
    onToggleRead,
    onToggleStar,
    searchInputRef,
    selectedThreadId,
  ]);
}
