import { useState, type FormEvent } from "react";
import { ChevronDown, Paperclip, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatFileSize } from "@/lib/format";
import type {
  Account,
  Attachment,
  ComposePayload,
} from "../../types/mail.types";

interface ComposeDialogProps {
  open: boolean;
  accounts: Account[];
  activeAccount: Account;
  onOpenChange: (open: boolean) => void;
  onSend: (payload: ComposePayload) => void;
  onSaveDraft: (payload: ComposePayload) => void;
}

const SAMPLE_ATTACHMENTS: Omit<Attachment, "id">[] = [
  {
    name: "design-review-notes.pdf",
    sizeBytes: 342_000,
    mimeType: "application/pdf",
  },
  {
    name: "layout-specs.png",
    sizeBytes: 518_400,
    mimeType: "image/png",
  },
];

export function ComposeDialog({
  open,
  accounts,
  activeAccount,
  onOpenChange,
  onSend,
  onSaveDraft,
}: ComposeDialogProps) {
  const [accountId, setAccountId] = useState(activeAccount.id);
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [showCc, setShowCc] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  const selectedAccount =
    accounts.find((acc) => acc.id === accountId) ?? activeAccount;

  const canSend = to.trim().length > 0 && subject.trim().length > 0;

  const resetForm = () => {
    setAccountId(activeAccount.id);
    setTo("");
    setCc("");
    setShowCc(false);
    setSubject("");
    setBody("");
    setAttachments([]);
  };

  const buildPayload = (): ComposePayload => ({
    accountId: selectedAccount.id,
    to: to.trim(),
    cc: showCc ? cc.trim() : undefined,
    subject: subject.trim(),
    body,
    attachments,
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSend) {
      return;
    }
    onSend(buildPayload());
    resetForm();
    onOpenChange(false);
  };

  const handleSaveDraft = () => {
    onSaveDraft(buildPayload());
    resetForm();
    onOpenChange(false);
  };

  const handleDiscard = () => {
    resetForm();
    onOpenChange(false);
  };

  const handleAddSampleAttachment = () => {
    const sample =
      SAMPLE_ATTACHMENTS[attachments.length % SAMPLE_ATTACHMENTS.length];
    setAttachments((prev) => [
      ...prev,
      {
        ...sample,
        id: `draft-att-${Date.now()}-${prev.length}`,
      },
    ]);
  };

  const handleRemoveAttachment = (attachmentId: string) => {
    setAttachments((prev) => prev.filter((item) => item.id !== attachmentId));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-[620px]">
        <DialogHeader className="border-b border-border px-5 py-3.5">
          <DialogTitle className="text-[14px] font-semibold">
            New Message
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col">
          {/* From row */}
          <div className="flex items-center gap-3 border-b border-border/70 px-5 py-2 text-[13px]">
            <span className="w-12 shrink-0 text-muted-foreground">From</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="-ml-1.5 inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[13px] font-medium text-foreground transition-colors hover:bg-accent"
                >
                  <span>{selectedAccount.email}</span>
                  <ChevronDown
                    className="size-3.5 text-muted-foreground"
                    strokeWidth={1.75}
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {accounts.map((account) => (
                  <DropdownMenuItem
                    key={account.id}
                    onClick={() => setAccountId(account.id)}
                  >
                    <span className="font-medium">{account.name}</span>
                    <span className="ml-1.5 text-muted-foreground">
                      &lt;{account.email}&gt;
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* To row */}
          <div className="flex items-center gap-3 border-b border-border/70 px-5 py-1.5 text-[13px]">
            <label
              htmlFor="compose-to"
              className="w-12 shrink-0 text-muted-foreground"
            >
              To
            </label>
            <Input
              id="compose-to"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              placeholder="recipient@domain.com"
              className="h-8 border-0 bg-transparent px-0 text-[13px] shadow-none focus-visible:ring-0"
            />
            {!showCc && (
              <button
                type="button"
                onClick={() => setShowCc(true)}
                className="shrink-0 text-[12px] text-muted-foreground hover:text-foreground"
              >
                Cc
              </button>
            )}
          </div>

          {/* Optional Cc row */}
          {showCc && (
            <div className="flex items-center gap-3 border-b border-border/70 px-5 py-1.5 text-[13px]">
              <label
                htmlFor="compose-cc"
                className="w-12 shrink-0 text-muted-foreground"
              >
                Cc
              </label>
              <Input
                id="compose-cc"
                value={cc}
                onChange={(event) => setCc(event.target.value)}
                placeholder="cc@domain.com"
                className="h-8 border-0 bg-transparent px-0 text-[13px] shadow-none focus-visible:ring-0"
              />
            </div>
          )}

          {/* Subject row */}
          <div className="flex items-center gap-3 border-b border-border/70 px-5 py-1.5 text-[13px]">
            <label
              htmlFor="compose-subject"
              className="w-12 shrink-0 text-muted-foreground"
            >
              Subject
            </label>
            <Input
              id="compose-subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="Subject"
              className="h-8 border-0 bg-transparent px-0 text-[13px] font-medium shadow-none focus-visible:ring-0"
            />
          </div>

          {/* Body */}
          <Textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Write your message..."
            rows={10}
            className="min-h-[220px] resize-none rounded-none border-0 bg-transparent px-5 py-3.5 text-[14px] leading-relaxed shadow-none focus-visible:ring-0"
          />

          {/* Attachments strip */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 border-t border-border/70 px-5 py-2.5">
              {attachments.map((attachment) => (
                <span
                  key={attachment.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-[12px]"
                >
                  <Paperclip
                    className="size-3 text-muted-foreground"
                    strokeWidth={1.75}
                  />
                  <span className="max-w-[160px] truncate font-medium">
                    {attachment.name}
                  </span>
                  <span className="tabular-nums text-[11px] text-muted-foreground">
                    {formatFileSize(attachment.sizeBytes)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveAttachment(attachment.id)}
                    aria-label={`Remove ${attachment.name}`}
                    className="ml-0.5 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3" strokeWidth={1.75} />
                  </button>
                </span>
              ))}
            </div>
          )}

          <DialogFooter className="flex items-center justify-between border-t border-border bg-muted/20 px-5 py-3 sm:justify-between">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleAddSampleAttachment}
                className="h-8 gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
              >
                <Paperclip className="size-3.5" strokeWidth={1.75} />
                Attach file
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDiscard}
                className="h-8 text-[12px]"
              >
                Discard
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSaveDraft}
                className="h-8 text-[12px]"
              >
                Save Draft
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={!canSend}
                className="h-8 gap-1.5 text-[12px]"
              >
                <Send className="size-3.5" strokeWidth={1.75} />
                Send
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
