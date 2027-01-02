import {
  Archive,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Inbox,
  Mail,
  MailOpen,
  Star,
  Tag,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { LABEL_COLOR_STYLES, SNOOZE_PRESETS } from "../../constants/folders";
import type {
  FolderId,
  MailLabel,
  MailThread,
  ReplyMode,
} from "../../types/mail.types";
import { MailEmptyState } from "./MailEmptyState";
import { MailMessageCard } from "./MailMessageCard";
import { QuickReplyBox } from "./QuickReplyBox";

interface MailReaderPaneProps {
  thread: MailThread | null;
  labels: MailLabel[];
  activeAccountEmail: string;
  folderTitle: string;
  canNavigatePrev: boolean;
  canNavigateNext: boolean;
  onNavigate: (direction: "prev" | "next") => void;
  onToggleStar: (threadId: string) => void;
  onToggleRead: (threadId: string) => void;
  onMoveToFolder: (
    threadId: string,
    folder: Exclude<FolderId, "starred">,
    snoozedUntilLabel?: string,
  ) => void;
  onDeletePermanently: (threadId: string) => void;
  onToggleLabel: (threadId: string, labelId: string) => void;
  onSendReply: (threadId: string, body: string, mode: ReplyMode) => void;
}

export function MailReaderPane({
  thread,
  labels,
  activeAccountEmail,
  folderTitle,
  canNavigatePrev,
  canNavigateNext,
  onNavigate,
  onToggleStar,
  onToggleRead,
  onMoveToFolder,
  onDeletePermanently,
  onToggleLabel,
  onSendReply,
}: MailReaderPaneProps) {
  if (!thread) {
    return (
      <section
        aria-label="Reading pane"
        className="flex h-full min-h-0 flex-col bg-background"
      >
        <div className="h-[52px] shrink-0 border-b border-border" />
        <div className="min-h-0 flex-1">
          <MailEmptyState folderTitle={folderTitle} />
        </div>
      </section>
    );
  }

  const latestMessage = thread.messages[thread.messages.length - 1];
  const replyTargetMessage =
    [...thread.messages]
      .reverse()
      .find((msg) => msg.sender.email !== activeAccountEmail) ?? latestMessage;
  const threadLabels = labels.filter((label) =>
    thread.labelIds.includes(label.id),
  );
  const isInTrash = thread.folder === "trash";
  const isArchived = thread.folder === "archive";

  return (
    <section
      aria-label="Reading pane"
      className="flex h-full min-h-0 flex-col bg-background"
    >
      {/* Top 52px action toolbar aligned across all 3 panes */}
      <header className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-border px-4">
        <div className="flex items-center gap-1">
          {isArchived || isInTrash ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onMoveToFolder(thread.id, "inbox")}
                  className="size-8 text-muted-foreground hover:text-foreground"
                  aria-label="Move to Inbox"
                >
                  <Inbox className="size-4" strokeWidth={1.75} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Move to Inbox</TooltipContent>
            </Tooltip>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onMoveToFolder(thread.id, "archive")}
                  className="size-8 text-muted-foreground hover:text-foreground"
                  aria-label="Archive (E)"
                >
                  <Archive className="size-4" strokeWidth={1.75} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Archive (E)</TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() =>
                  isInTrash
                    ? onDeletePermanently(thread.id)
                    : onMoveToFolder(thread.id, "trash")
                }
                className="size-8 text-muted-foreground hover:text-destructive"
                aria-label={isInTrash ? "Delete permanently" : "Move to Trash"}
              >
                <Trash2 className="size-4" strokeWidth={1.75} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {isInTrash ? "Delete permanently" : "Move to Trash"}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onToggleRead(thread.id)}
                className="size-8 text-muted-foreground hover:text-foreground"
                aria-label={
                  thread.isUnread ? "Mark as read (U)" : "Mark as unread (U)"
                }
              >
                {thread.isUnread ? (
                  <MailOpen className="size-4" strokeWidth={1.75} />
                ) : (
                  <Mail className="size-4" strokeWidth={1.75} />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {thread.isUnread ? "Mark as read (U)" : "Mark as unread (U)"}
            </TooltipContent>
          </Tooltip>

          <Separator orientation="vertical" className="mx-1 h-4" />

          {/* Snooze Popover */}
          <Popover>
            <Tooltip>
              <TooltipTrigger asChild>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-foreground"
                    aria-label="Snooze conversation"
                  >
                    <Clock className="size-4" strokeWidth={1.75} />
                  </Button>
                </PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent>Snooze</TooltipContent>
            </Tooltip>
            <PopoverContent align="start" className="w-56 p-1.5">
              <div className="px-2 py-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Snooze until
              </div>
              {SNOOZE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onMoveToFolder(
                      thread.id,
                      "snoozed",
                      `${preset.label}, ${preset.detail}`,
                    )
                  }
                  className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[13px] transition-colors hover:bg-accent"
                >
                  <span>{preset.label}</span>
                  <span className="tabular-nums text-[11px] text-muted-foreground">
                    {preset.detail}
                  </span>
                </button>
              ))}
            </PopoverContent>
          </Popover>

          {/* Labels Popover */}
          <Popover>
            <Tooltip>
              <TooltipTrigger asChild>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-foreground"
                    aria-label="Manage labels"
                  >
                    <Tag className="size-4" strokeWidth={1.75} />
                  </Button>
                </PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent>Labels</TooltipContent>
            </Tooltip>
            <PopoverContent align="start" className="w-48 p-1.5">
              <div className="px-2 py-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Apply labels
              </div>
              {labels.map((label) => {
                const isApplied = thread.labelIds.includes(label.id);
                const style = LABEL_COLOR_STYLES[label.color];
                return (
                  <button
                    key={label.id}
                    type="button"
                    onClick={() => onToggleLabel(thread.id, label.id)}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[13px] transition-colors hover:bg-accent"
                  >
                    <span className="flex items-center gap-2">
                      <span className={cn("size-2 rounded-full", style.dot)} />
                      <span>{label.name}</span>
                    </span>
                    {isApplied && (
                      <Check
                        className="size-3.5 text-primary"
                        strokeWidth={2}
                      />
                    )}
                  </button>
                );
              })}
            </PopoverContent>
          </Popover>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onToggleStar(thread.id)}
                className={cn(
                  "size-8",
                  thread.isStarred
                    ? "text-amber-500 hover:text-amber-600"
                    : "text-muted-foreground hover:text-foreground",
                )}
                aria-label={thread.isStarred ? "Unstar (S)" : "Star (S)"}
              >
                <Star
                  className={cn(
                    "size-4",
                    thread.isStarred && "fill-amber-500",
                  )}
                  strokeWidth={1.75}
                />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {thread.isStarred ? "Unstar (S)" : "Star (S)"}
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Thread Prev/Next navigation */}
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={!canNavigatePrev}
                onClick={() => onNavigate("prev")}
                className="size-8 text-muted-foreground hover:text-foreground"
                aria-label="Previous conversation (K)"
              >
                <ChevronLeft className="size-4" strokeWidth={1.75} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Previous (K)</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={!canNavigateNext}
                onClick={() => onNavigate("next")}
                className="size-8 text-muted-foreground hover:text-foreground"
                aria-label="Next conversation (J)"
              >
                <ChevronRight className="size-4" strokeWidth={1.75} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Next (J)</TooltipContent>
          </Tooltip>
        </div>
      </header>

      {/* Scrollable thread content */}
      <ScrollArea className="min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]>div]:!block">
        <div className="px-6 py-5">
          {/* Subject & metadata header */}
          <div className="border-b border-border/70 pb-4">
            <h1 className="text-[18px] font-semibold leading-snug tracking-tight text-foreground">
              {thread.subject}
            </h1>

            {(threadLabels.length > 0 || thread.snoozedUntilLabel) && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {thread.snoozedUntilLabel && (
                  <Badge
                    variant="secondary"
                    className="gap-1.5 font-normal text-[11px]"
                  >
                    <Clock className="size-3" strokeWidth={1.75} />
                    Snoozed until {thread.snoozedUntilLabel}
                  </Badge>
                )}
                {threadLabels.map((label) => (
                  <Badge
                    key={label.id}
                    variant="outline"
                    className={cn(
                      "gap-1.5 border text-[11px] font-medium",
                      LABEL_COLOR_STYLES[label.color].pill,
                    )}
                  >
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        LABEL_COLOR_STYLES[label.color].dot,
                      )}
                    />
                    {label.name}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Stacked conversation messages */}
          <div>
            {thread.messages.map((message, index) => (
              <MailMessageCard
                key={message.id}
                message={message}
                isLatest={index === thread.messages.length - 1}
                isCollapsible={thread.messages.length > 1}
              />
            ))}
          </div>
        </div>
      </ScrollArea>

      {/* Anchored progressive inline reply box */}
      {replyTargetMessage && (
        <QuickReplyBox
          key={thread.id}
          recipientName={replyTargetMessage.sender.name}
          recipientEmail={replyTargetMessage.sender.email}
          onSendReply={(body, mode) => onSendReply(thread.id, body, mode)}
        />
      )}
    </section>
  );
}
