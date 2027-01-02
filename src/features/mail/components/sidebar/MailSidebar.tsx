import { useState, type FormEvent } from "react";
import {
  Archive,
  Clock,
  FileEdit,
  Inbox,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Send,
  SquarePen,
  Star,
  Sun,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  LABEL_COLOR_STYLES,
  SECONDARY_FOLDERS,
  SYSTEM_FOLDERS,
} from "../../constants/folders";
import type {
  Account,
  FolderCounts,
  FolderId,
  LabelColor,
  MailLabel,
} from "../../types/mail.types";
import { AccountSwitcher } from "./AccountSwitcher";

const FOLDER_ICONS: Record<FolderId, LucideIcon> = {
  inbox: Inbox,
  starred: Star,
  snoozed: Clock,
  sent: Send,
  drafts: FileEdit,
  archive: Archive,
  trash: Trash2,
};

const LABEL_COLOR_OPTIONS: LabelColor[] = [
  "indigo",
  "violet",
  "sky",
  "emerald",
  "amber",
  "rose",
];

interface MailSidebarProps {
  accounts: Account[];
  activeAccount: Account;
  labels: MailLabel[];
  activeFolder: FolderId;
  activeLabelId: string | null;
  folderCounts: FolderCounts;
  labelCounts: Record<string, number>;
  collapsed: boolean;
  onSelectAccount: (accountId: string) => void;
  onOpenAddAccount: () => void;
  onSignOut: (accountId: string) => void;
  onSelectFolder: (folder: FolderId) => void;
  onSelectLabel: (labelId: string) => void;
  onCreateLabel: (name: string, color: LabelColor) => Promise<void>;
  onOpenCompose: () => void;
  onToggleCollapse: () => void;
}

export function MailSidebar({
  accounts,
  activeAccount,
  labels,
  activeFolder,
  activeLabelId,
  folderCounts,
  labelCounts,
  collapsed,
  onSelectAccount,
  onOpenAddAccount,
  onSignOut,
  onSelectFolder,
  onSelectLabel,
  onCreateLabel,
  onOpenCompose,
  onToggleCollapse,
}: MailSidebarProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [labelPopoverOpen, setLabelPopoverOpen] = useState(false);
  const [newLabelName, setNewLabelName] = useState("");
  const [newLabelColor, setNewLabelColor] = useState<LabelColor>("indigo");
  const [labelError, setLabelError] = useState<string | null>(null);

  const storagePercent = Math.min(
    100,
    Math.round((activeAccount.storageUsedGb / activeAccount.storageLimitGb) * 100),
  );

  const handleCreateLabelSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = newLabelName.trim();
    if (!trimmed) return;
    setLabelError(null);
    try {
      await onCreateLabel(trimmed, newLabelColor);
      setNewLabelName("");
      setLabelPopoverOpen(false);
    } catch (err) {
      setLabelError(
        err instanceof Error ? err.message : "Could not create label.",
      );
    }
  };

  const renderFolderButton = (folderId: FolderId, label: string) => {
    const Icon = FOLDER_ICONS[folderId];
    const isActive = activeLabelId === null && activeFolder === folderId;
    const count = folderCounts[folderId];

    const button = (
      <button
        key={folderId}
        type="button"
        onClick={() => onSelectFolder(folderId)}
        className={cn(
          "group flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors duration-150",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
          collapsed && "justify-center px-0",
          isActive
            ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
            : "font-normal text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
        )}
      >
        <Icon
          className={cn(
            "size-4 shrink-0 transition-colors duration-150",
            isActive
              ? "text-primary"
              : "text-muted-foreground group-hover:text-sidebar-foreground",
          )}
          strokeWidth={1.75}
        />
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 truncate text-left">{label}</span>
            {count > 0 && (
              <span
                className={cn(
                  "tabular-nums rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-none",
                  isActive
                    ? "bg-primary/12 text-primary"
                    : "text-muted-foreground",
                )}
              >
                {count}
              </span>
            )}
          </>
        )}
      </button>
    );

    if (!collapsed) {
      return button;
    }

    return (
      <Tooltip key={folderId}>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="right" className="flex items-center gap-2">
          <span>{label}</span>
          {count > 0 && (
            <span className="tabular-nums text-muted-foreground">{count}</span>
          )}
        </TooltipContent>
      </Tooltip>
    );
  };

  return (
    <aside className="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground select-none">
      {/* Top 52px bar aligned across all 3 panes */}
      <div
        className={cn(
          "flex h-[52px] shrink-0 items-center border-b border-sidebar-border px-2.5",
          collapsed ? "justify-center" : "justify-between gap-1",
        )}
      >
        {!collapsed && (
          <AccountSwitcher
            accounts={accounts}
            activeAccount={activeAccount}
            collapsed={false}
            onSelectAccount={onSelectAccount}
            onOpenAddAccount={onOpenAddAccount}
            onSignOut={onSignOut}
          />
        )}

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onToggleCollapse}
              className="size-8 shrink-0 text-muted-foreground hover:text-sidebar-foreground"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" strokeWidth={1.75} />
              ) : (
                <PanelLeftClose className="size-4" strokeWidth={1.75} />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">
            {collapsed ? "Expand sidebar" : "Collapse sidebar"}
          </TooltipContent>
        </Tooltip>
      </div>

      {/* Collapsed account switcher */}
      {collapsed && (
        <div className="flex justify-center pt-2.5">
          <AccountSwitcher
            accounts={accounts}
            activeAccount={activeAccount}
            collapsed
            onSelectAccount={onSelectAccount}
            onOpenAddAccount={onOpenAddAccount}
            onSignOut={onSignOut}
          />
        </div>
      )}

      {/* Primary Compose CTA */}
      <div className={cn("shrink-0 px-2.5 pt-3 pb-2", collapsed && "px-2")}>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="icon"
                onClick={onOpenCompose}
                className="h-9 w-full shadow-xs"
                aria-label="Compose new message"
              >
                <SquarePen className="size-4" strokeWidth={1.75} />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Compose (C)</TooltipContent>
          </Tooltip>
        ) : (
          <Button
            type="button"
            onClick={onOpenCompose}
            className="h-9 w-full justify-between px-3 text-[13px] font-medium shadow-xs"
          >
            <span className="flex items-center gap-2">
              <SquarePen className="size-4" strokeWidth={1.75} />
              Compose
            </span>
            <kbd className="rounded bg-primary-foreground/18 px-1.5 py-0.5 font-sans text-[10px] font-medium text-primary-foreground/90">
              C
            </kbd>
          </Button>
        )}
      </div>

      {/* Navigation Folders & Labels */}
      <ScrollArea className="min-h-0 flex-1 px-2 [&_[data-slot=scroll-area-viewport]>div]:!block">
        <div className="space-y-0.5 py-1">
          {SYSTEM_FOLDERS.map((folder) =>
            renderFolderButton(folder.id, folder.label),
          )}
        </div>

        <Separator className="my-2.5 bg-sidebar-border" />

        <div className="space-y-0.5">
          {SECONDARY_FOLDERS.map((folder) =>
            renderFolderButton(folder.id, folder.label),
          )}
        </div>

        {!collapsed ? (
          <div className="mt-5 pb-3">
            <div className="flex items-center justify-between px-2.5 pb-1.5">
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Labels
              </span>

              <Popover open={labelPopoverOpen} onOpenChange={setLabelPopoverOpen}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        aria-label="Create label"
                        className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
                      >
                        <Plus className="size-3.5" strokeWidth={1.75} />
                      </button>
                    </PopoverTrigger>
                  </TooltipTrigger>
                  <TooltipContent side="right">New label</TooltipContent>
                </Tooltip>

                <PopoverContent align="start" className="w-56 p-3">
                  <form onSubmit={handleCreateLabelSubmit} className="space-y-2.5">
                    <div className="text-[12px] font-semibold">New label</div>
                    <Input
                      value={newLabelName}
                      onChange={(event) => setNewLabelName(event.target.value)}
                      placeholder="Label name"
                      maxLength={32}
                      className="h-8 text-[12px]"
                    />
                    <div className="flex items-center gap-1.5">
                      {LABEL_COLOR_OPTIONS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setNewLabelColor(color)}
                          aria-label={`Select ${color} color`}
                          className={cn(
                            "flex size-5 items-center justify-center rounded-full border",
                            newLabelColor === color
                              ? "border-foreground"
                              : "border-transparent",
                          )}
                        >
                          <span
                            className={cn(
                              "size-3 rounded-full",
                              LABEL_COLOR_STYLES[color].dot,
                            )}
                          />
                        </button>
                      ))}
                    </div>
                    {labelError && (
                      <p className="text-[11px] text-destructive">{labelError}</p>
                    )}
                    <Button
                      type="submit"
                      size="sm"
                      disabled={!newLabelName.trim()}
                      className="h-7 w-full text-[12px]"
                    >
                      Create label
                    </Button>
                  </form>
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-0.5">
              {labels.map((label) => {
                const isActive = activeLabelId === label.id;
                const count = labelCounts[label.id] ?? 0;
                const colorStyle = LABEL_COLOR_STYLES[label.color];
                return (
                  <button
                    key={label.id}
                    type="button"
                    onClick={() => onSelectLabel(label.id)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors duration-150",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                      isActive
                        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                        : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                    )}
                  >
                    <span
                      className={cn("size-2 shrink-0 rounded-full", colorStyle.dot)}
                    />
                    <span className="min-w-0 flex-1 truncate text-left">
                      {label.name}
                    </span>
                    {count > 0 && (
                      <span className="tabular-nums text-[11px] text-muted-foreground">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-3 flex flex-col items-center gap-1 pb-3">
            <Separator className="mb-2 bg-sidebar-border" />
            {labels.map((label) => {
              const isActive = activeLabelId === label.id;
              const colorStyle = LABEL_COLOR_STYLES[label.color];
              return (
                <Tooltip key={label.id}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => onSelectLabel(label.id)}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-md transition-colors duration-150",
                        isActive
                          ? "bg-sidebar-accent"
                          : "hover:bg-sidebar-accent/60",
                      )}
                      aria-label={label.name}
                    >
                      <span
                        className={cn("size-2.5 rounded-full", colorStyle.dot)}
                      />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">{label.name}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        )}
      </ScrollArea>

      {/* Bottom utility footer */}
      <div
        className={cn(
          "shrink-0 border-t border-sidebar-border px-3 py-2.5",
          collapsed && "flex justify-center px-2",
        )}
      >
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                className="size-8 text-muted-foreground hover:text-sidebar-foreground"
                aria-label="Toggle color theme"
              >
                {resolvedTheme === "dark" ? (
                  <Sun className="size-4" strokeWidth={1.75} />
                ) : (
                  <Moon className="size-4" strokeWidth={1.75} />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {resolvedTheme === "dark" ? "Light mode" : "Dark mode"}
            </TooltipContent>
          </Tooltip>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="truncate">{activeAccount.provider}</span>
                <span className="tabular-nums shrink-0">
                  {activeAccount.storageUsedGb} / {activeAccount.storageLimitGb} GB
                </span>
              </div>
              <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-sidebar-border">
                <div
                  className="h-full rounded-full bg-primary/70 transition-all duration-300"
                  style={{ width: `${storagePercent}%` }}
                />
              </div>
            </div>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={toggleTheme}
                  className="size-7 shrink-0 text-muted-foreground hover:text-sidebar-foreground"
                  aria-label="Toggle color theme"
                >
                  {resolvedTheme === "dark" ? (
                    <Sun className="size-3.5" strokeWidth={1.75} />
                  ) : (
                    <Moon className="size-3.5" strokeWidth={1.75} />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">
                {resolvedTheme === "dark" ? "Switch to light" : "Switch to dark"}
              </TooltipContent>
            </Tooltip>
          </div>
        )}
      </div>
    </aside>
  );
}
