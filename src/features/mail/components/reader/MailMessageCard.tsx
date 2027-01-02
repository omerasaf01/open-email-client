import { useState } from "react";
import { ChevronDown, ChevronRight, FileText, Image as ImageIcon, Paperclip } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { formatFileSize, formatFullDateTime, formatThreadTimestamp, getInitials } from "@/lib/format";
import type { Attachment, MailMessage } from "../../types/mail.types";

interface MailMessageCardProps {
  message: MailMessage;
  isLatest: boolean;
  isCollapsible: boolean;
}

function getAttachmentIcon(mimeType: string) {
  if (mimeType.startsWith("image/")) {
    return ImageIcon;
  }
  if (mimeType === "application/pdf" || mimeType.startsWith("text/")) {
    return FileText;
  }
  return Paperclip;
}

function AttachmentChip({ attachment }: { attachment: Attachment }) {
  const Icon = getAttachmentIcon(attachment.mimeType);

  return (
    <button
      type="button"
      className="group inline-flex items-center gap-2 rounded-md border border-border bg-muted/35 px-2.5 py-1.5 text-left transition-colors duration-150 hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Icon
        className="size-3.5 shrink-0 text-muted-foreground group-hover:text-foreground"
        strokeWidth={1.75}
      />
      <span className="max-w-[180px] truncate text-[12px] font-medium text-foreground">
        {attachment.name}
      </span>
      <span className="tabular-nums shrink-0 text-[11px] text-muted-foreground">
        {formatFileSize(attachment.sizeBytes)}
      </span>
    </button>
  );
}

export function MailMessageCard({
  message,
  isLatest,
  isCollapsible,
}: MailMessageCardProps) {
  const [expanded, setExpanded] = useState(isLatest);

  const recipientSummary = message.to.map((person) => person.name).join(", ");
  const ccSummary = message.cc?.map((person) => person.name).join(", ");

  if (!expanded && isCollapsible) {
    return (
      <div className="border-b border-border/70 py-3">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="flex w-full items-center gap-3 rounded-md px-2 py-1 text-left transition-colors duration-150 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronRight
            className="size-3.5 shrink-0 text-muted-foreground"
            strokeWidth={1.75}
          />
          <Avatar className="size-6 shrink-0">
            <AvatarFallback className="bg-secondary text-[10px] font-semibold text-secondary-foreground">
              {getInitials(message.sender.name)}
            </AvatarFallback>
          </Avatar>
          <span className="shrink-0 text-[13px] font-medium text-foreground">
            {message.sender.name}
          </span>
          <span className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground">
            {message.body.replace(/\s+/g, " ").trim()}
          </span>
          <span className="tabular-nums shrink-0 text-[11px] text-muted-foreground">
            {formatThreadTimestamp(message.sentAt)}
          </span>
        </button>
      </div>
    );
  }

  return (
    <article className="border-b border-border/70 py-5 last:border-b-0">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <Avatar className="mt-0.5 size-8 shrink-0">
            <AvatarFallback className="bg-secondary text-[11px] font-semibold text-secondary-foreground">
              {getInitials(message.sender.name)}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-[13px] font-semibold text-foreground">
                {message.sender.name}
              </span>
              <span className="truncate text-[12px] text-muted-foreground">
                &lt;{message.sender.email}&gt;
              </span>
            </div>
            <div className="mt-0.5 truncate text-[12px] text-muted-foreground">
              <span>To {recipientSummary}</span>
              {ccSummary ? <span> · Cc {ccSummary}</span> : null}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <time
            dateTime={message.sentAt}
            className="tabular-nums text-[11px] text-muted-foreground"
          >
            {formatFullDateTime(message.sentAt)}
          </time>
          {isCollapsible && !isLatest && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Collapse message"
              className={cn(
                "rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              )}
            >
              <ChevronDown className="size-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 pl-11">
        <div className="max-w-[68ch] whitespace-pre-line text-[14px] leading-relaxed text-foreground/90">
          {message.body}
        </div>

        {message.attachments.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {message.attachments.map((attachment) => (
              <AttachmentChip key={attachment.id} attachment={attachment} />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
