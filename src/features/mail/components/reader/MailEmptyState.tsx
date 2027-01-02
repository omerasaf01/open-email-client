import { MailOpen } from "lucide-react";
import { MAIL_SHORTCUTS } from "../../constants/folders";

interface MailEmptyStateProps {
  folderTitle: string;
}

export function MailEmptyState({ folderTitle }: MailEmptyStateProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      <div className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted/40 text-muted-foreground">
        <MailOpen className="size-5" strokeWidth={1.6} />
      </div>

      <h2 className="mt-4 text-sm font-semibold text-foreground">
        No conversation selected
      </h2>
      <p className="mt-1 max-w-xs text-[13px] text-muted-foreground">
        Select a message from {folderTitle} to read it here, or use a keyboard
        shortcut to move faster.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-2.5 rounded-lg border border-border/80 bg-muted/25 px-5 py-4 text-left">
        {MAIL_SHORTCUTS.map((shortcut) => (
          <div
            key={shortcut.description}
            className="flex items-center justify-between gap-4 text-[12px]"
          >
            <span className="text-muted-foreground">{shortcut.description}</span>
            <span className="flex items-center gap-1 shrink-0">
              {shortcut.keys.map((key) => (
                <kbd
                  key={key}
                  className="inline-flex min-w-5 items-center justify-center rounded border border-border bg-background px-1.5 py-0.5 font-sans text-[11px] font-medium text-foreground shadow-2xs"
                >
                  {key}
                </kbd>
              ))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
