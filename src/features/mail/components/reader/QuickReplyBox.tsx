import { useState, type KeyboardEvent } from "react";
import { Forward, Reply, ReplyAll, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { ReplyMode } from "../../types/mail.types";

interface QuickReplyBoxProps {
  recipientName: string;
  recipientEmail: string;
  onSendReply: (body: string, mode: ReplyMode) => void;
}

const MODE_LABELS: Record<ReplyMode, string> = {
  reply: "Reply",
  replyAll: "Reply All",
  forward: "Forward",
};

export function QuickReplyBox({
  recipientName,
  recipientEmail,
  onSendReply,
}: QuickReplyBoxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<ReplyMode>("reply");
  const [body, setBody] = useState("");

  const openWithMode = (nextMode: ReplyMode) => {
    setMode(nextMode);
    setIsOpen(true);
  };

  const handleCancel = () => {
    setIsOpen(false);
    setBody("");
  };

  const handleSend = () => {
    const trimmed = body.trim();
    if (!trimmed) {
      return;
    }
    onSendReply(trimmed, mode);
    setBody("");
    setIsOpen(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      handleSend();
    }
  };

  if (!isOpen) {
    return (
      <div className="shrink-0 border-t border-border bg-background px-6 py-3">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 transition-colors hover:border-border/90 hover:bg-muted/45">
          <button
            type="button"
            onClick={() => openWithMode("reply")}
            className="min-w-0 flex-1 truncate text-left text-[13px] text-muted-foreground focus-visible:outline-none"
          >
            Reply to <span className="font-medium text-foreground">{recipientName}</span>...
          </button>

          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => openWithMode("reply")}
              className="h-7 gap-1.5 px-2 text-[12px]"
            >
              <Reply className="size-3.5" strokeWidth={1.75} />
              Reply
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => openWithMode("replyAll")}
              className="h-7 gap-1.5 px-2 text-[12px]"
            >
              <ReplyAll className="size-3.5" strokeWidth={1.75} />
              All
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => openWithMode("forward")}
              className="h-7 gap-1.5 px-2 text-[12px]"
            >
              <Forward className="size-3.5" strokeWidth={1.75} />
              Forward
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="shrink-0 border-t border-border bg-background px-6 py-3.5">
      <div className="rounded-lg border border-border bg-card shadow-xs">
        <div className="flex items-center justify-between border-b border-border/70 px-3 py-2">
          <div className="flex items-center gap-1.5">
            {(["reply", "replyAll", "forward"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setMode(item)}
                className={cn(
                  "rounded px-2 py-0.5 text-[11px] font-medium transition-colors duration-150",
                  mode === item
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {MODE_LABELS[item]}
              </button>
            ))}
            <span className="ml-1.5 truncate text-[12px] text-muted-foreground">
              {mode === "forward" ? "Forward thread" : `to ${recipientEmail}`}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCancel}
            aria-label="Discard reply"
            className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X className="size-3.5" strokeWidth={1.75} />
          </button>
        </div>

        <Textarea
          autoFocus
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={`Write your ${MODE_LABELS[mode].toLowerCase()}...`}
          rows={4}
          className="min-h-[96px] resize-none border-0 bg-transparent px-3 py-2.5 text-[13px] leading-relaxed shadow-none focus-visible:ring-0"
        />

        <div className="flex items-center justify-between border-t border-border/70 px-3 py-2">
          <span className="text-[11px] text-muted-foreground">
            Press Ctrl/Cmd + Enter to send
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCancel}
              className="h-7 text-[12px]"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!body.trim()}
              onClick={handleSend}
              className="h-7 gap-1.5 text-[12px]"
            >
              <Send className="size-3" strokeWidth={1.75} />
              Send
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
