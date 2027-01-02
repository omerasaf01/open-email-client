import type { KeyboardEvent, MouseEvent } from "react";
import { Clock, Paperclip, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatThreadTimestamp } from "@/lib/format";
import { LABEL_COLOR_STYLES } from "../../constants/folders";
import type { MailLabel, MailThread } from "../../types/mail.types";

interface MailListItemProps {
  thread: MailThread;
  labels: MailLabel[];
  isSelected: boolean;
  onSelect: (threadId: string) => void;
  onToggleStar: (threadId: string) => void;
}

export function MailListItem({
  thread,
  labels,
  isSelected,
  onSelect,
  onToggleStar,
}: MailListItemProps) {
  const latestMessage = thread.messages[thread.messages.length - 1];
  const hasAttachments = thread.messages.some(
    (msg) => msg.attachments.length > 0,
  );
  const threadLabels = labels.filter((label) =>
    thread.labelIds.includes(label.id),
  );

  const handleRowKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(thread.id);
    }
  };

  const handleStarClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onToggleStar(thread.id);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-selected={isSelected}
      onClick={() => onSelect(thread.id)}
      onKeyDown={handleRowKeyDown}
      className={cn(
        "group relative mx-1.5 my-0.5 flex cursor-pointer flex-col gap-1 rounded-lg px-3 py-2.5 text-left transition-colors duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isSelected
          ? "bg-accent text-accent-foreground"
          : "hover:bg-accent/50",
      )}
    >
      {/* Row 1: Unread dot + Sender + Message count + Timestamp */}
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-label={thread.isUnread ? "Unread" : undefined}
            className={cn(
              "size-[7px] shrink-0 rounded-full transition-colors duration-150",
              thread.isUnread ? "bg-primary" : "bg-transparent",
            )}
          />
          <span
            className={cn(
              "truncate text-[13px] leading-snug",
              thread.isUnread
                ? "font-semibold text-foreground"
                : "font-medium text-foreground/85",
            )}
          >
            {latestMessage?.sender.name ?? "Unknown"}
          </span>
          {thread.messages.length > 1 && (
            <span className="tabular-nums shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium leading-none text-muted-foreground">
              {thread.messages.length}
            </span>
          )}
        </div>

        <span
          className={cn(
            "tabular-nums shrink-0 text-[11px]",
            thread.isUnread
              ? "font-medium text-primary"
              : "text-muted-foreground",
          )}
        >
          {formatThreadTimestamp(thread.updatedAt)}
        </span>
      </div>

      {/* Row 2: Subject + Star toggle */}
      <div className="flex min-w-0 items-center justify-between gap-2 pl-[15px]">
        <span
          className={cn(
            "truncate text-[13px] leading-snug",
            thread.isUnread
              ? "font-medium text-foreground"
              : "font-normal text-foreground/90",
          )}
        >
          {thread.subject}
        </span>

        <button
          type="button"
          onClick={handleStarClick}
          aria-label={thread.isStarred ? "Remove star" : "Star conversation"}
          className={cn(
            "shrink-0 rounded p-0.5 transition-opacity duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            thread.isStarred
              ? "text-amber-500 opacity-100"
              : "text-muted-foreground/70 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 hover:text-foreground",
          )}
        >
          <Star
            className={cn("size-3.5", thread.isStarred && "fill-amber-500")}
            strokeWidth={1.75}
          />
        </button>
      </div>

      {/* Row 3: Snippet + Attachment indicator + Labels */}
      <div className="flex min-w-0 items-center justify-between gap-2 pl-[15px]">
        <p className="min-w-0 flex-1 truncate text-[12px] leading-snug text-muted-foreground">
          {thread.snippet}
        </p>

        {(hasAttachments || thread.snoozedUntilLabel || threadLabels.length > 0) && (
          <div className="flex shrink-0 items-center gap-1.5">
            {thread.snoozedUntilLabel && (
              <Clock
                className="size-3 text-muted-foreground"
                strokeWidth={1.75}
              />
            )}
            {hasAttachments && (
              <Paperclip
                className="size-3 text-muted-foreground"
                strokeWidth={1.75}
              />
            )}
            {threadLabels.slice(0, 2).map((label) => (
              <span
                key={label.id}
                title={label.name}
                className={cn(
                  "size-2 rounded-full",
                  LABEL_COLOR_STYLES[label.color].dot,
                )}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
