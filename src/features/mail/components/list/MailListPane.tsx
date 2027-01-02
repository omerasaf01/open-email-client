import type { RefObject } from "react";
import { Inbox, RefreshCw, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type {
  MailFilter,
  MailLabel,
  MailThread,
} from "../../types/mail.types";
import { MailListItem } from "./MailListItem";

interface MailListPaneProps {
  title: string;
  threads: MailThread[];
  labels: MailLabel[];
  filter: MailFilter;
  searchQuery: string;
  selectedThreadId: string | null;
  searchInputRef: RefObject<HTMLInputElement | null>;
  isSyncing: boolean;
  syncMessage: string | null;
  onSync: () => void;
  onFilterChange: (filter: MailFilter) => void;
  onSearchChange: (query: string) => void;
  onSelectThread: (threadId: string) => void;
  onToggleStar: (threadId: string) => void;
  onClearFilters: () => void;
}

export function MailListPane({
  title,
  threads,
  labels,
  filter,
  searchQuery,
  selectedThreadId,
  searchInputRef,
  isSyncing,
  syncMessage,
  onSync,
  onFilterChange,
  onSearchChange,
  onSelectThread,
  onToggleStar,
  onClearFilters,
}: MailListPaneProps) {
  const unreadCount = threads.filter((thread) => thread.isUnread).length;
  const hasActiveFilters = filter === "unread" || searchQuery.trim().length > 0;

  return (
    <section
      aria-label={`${title} message list`}
      className="flex h-full min-h-0 flex-col bg-background"
    >
      {/* Top 52px bar aligned across all 3 panes */}
      <div className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-border px-3.5">
        <div className="flex min-w-0 items-baseline gap-2">
          <h1 className="truncate text-[14px] font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          <span className="tabular-nums shrink-0 text-[11px] text-muted-foreground">
            {unreadCount > 0 ? `${unreadCount} unread` : `${threads.length}`}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isSyncing}
                onClick={onSync}
                className="size-7 text-muted-foreground hover:text-foreground"
                aria-label="Sync mailbox"
              >
                <RefreshCw
                  className={cn("size-3.5", isSyncing && "animate-spin")}
                  strokeWidth={1.75}
                />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {isSyncing ? "Syncing..." : "Sync mailbox"}
            </TooltipContent>
          </Tooltip>

          <Tabs
            value={filter}
            onValueChange={(value) => onFilterChange(value as MailFilter)}
          >
            <TabsList className="h-7 p-0.5">
              <TabsTrigger value="all" className="h-6 px-2.5 text-[11px]">
                All
              </TabsTrigger>
              <TabsTrigger value="unread" className="h-6 px-2.5 text-[11px]">
                Unread
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {/* Search bar */}
      <div className="shrink-0 border-b border-border/70 px-3 py-2">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground"
            strokeWidth={1.75}
          />
          <Input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={`Search ${title.toLowerCase()}...`}
            aria-label={`Search ${title}`}
            className="h-8 bg-muted/40 pl-8 pr-8 text-[13px] shadow-none placeholder:text-muted-foreground/75 focus-visible:bg-background"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-3.5" strokeWidth={1.75} />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-2 rounded border border-border bg-background px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted-foreground">
              /
            </kbd>
          )}
        </div>

        {syncMessage && (
          <div className="mt-1.5 truncate px-0.5 text-[11px] text-muted-foreground">
            {syncMessage}
          </div>
        )}
      </div>

      {/* Scrollable thread list */}
      {threads.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-muted/40 text-muted-foreground">
            <Inbox className="size-4" strokeWidth={1.75} />
          </div>
          <p className="mt-3 text-[13px] font-medium text-foreground">
            {hasActiveFilters
              ? "No matching conversations"
              : `${title} is clear`}
          </p>
          <p className="mt-1 max-w-[22ch] text-[12px] text-muted-foreground">
            {hasActiveFilters
              ? "Try adjusting your search query or switching back to All."
              : "Messages moved or received here will appear in this list."}
          </p>
          {hasActiveFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClearFilters}
              className="mt-3 h-7 text-[12px]"
            >
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <ScrollArea className="min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]>div]:!block">
          <div className="py-1.5">
            {threads.map((thread) => (
              <MailListItem
                key={thread.id}
                thread={thread}
                labels={labels}
                isSelected={thread.id === selectedThreadId}
                onSelect={onSelectThread}
                onToggleStar={onToggleStar}
              />
            ))}
          </div>
        </ScrollArea>
      )}
    </section>
  );
}
