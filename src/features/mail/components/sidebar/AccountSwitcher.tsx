import { Check, ChevronsUpDown, LogOut, Plus } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getInitials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Account } from "../../types/mail.types";

interface AccountSwitcherProps {
  accounts: Account[];
  activeAccount: Account;
  collapsed: boolean;
  onSelectAccount: (accountId: string) => void;
  onOpenAddAccount: () => void;
  onSignOut: (accountId: string) => void;
}

export function AccountSwitcher({
  accounts,
  activeAccount,
  collapsed,
  onSelectAccount,
  onOpenAddAccount,
  onSignOut,
}: AccountSwitcherProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors duration-150",
            "hover:bg-sidebar-accent/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
            collapsed ? "justify-center px-1.5" : "min-w-0 flex-1",
          )}
          aria-label={`Active account: ${activeAccount.email}`}
        >
          <Avatar className="size-7 shrink-0">
            <AvatarFallback
              className={cn("text-[11px] font-semibold", activeAccount.avatarColor)}
            >
              {getInitials(activeAccount.name)}
            </AvatarFallback>
          </Avatar>

          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold leading-tight text-sidebar-foreground">
                  {activeAccount.name}
                </div>
                <div className="truncate text-[11px] leading-tight text-muted-foreground">
                  {activeAccount.email}
                </div>
              </div>
              <ChevronsUpDown
                className="size-3.5 shrink-0 text-muted-foreground"
                strokeWidth={1.75}
              />
            </>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Accounts
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {accounts.map((account) => {
          const isActive = account.id === activeAccount.id;
          return (
            <DropdownMenuItem
              key={account.id}
              onClick={() => onSelectAccount(account.id)}
              className="flex cursor-pointer items-center gap-2.5 py-2"
            >
              <Avatar className="size-7 shrink-0">
                <AvatarFallback
                  className={cn("text-[11px] font-semibold", account.avatarColor)}
                >
                  {getInitials(account.name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium">
                  {account.name}
                </div>
                <div className="truncate text-[11px] text-muted-foreground">
                  {account.email} · {account.provider}
                </div>
              </div>
              {isActive && (
                <Check className="size-4 shrink-0 text-primary" strokeWidth={2} />
              )}
            </DropdownMenuItem>
          );
        })}

        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={onOpenAddAccount}
          className="cursor-pointer gap-2 text-[13px]"
        >
          <Plus className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
          Add account...
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => onSignOut(activeAccount.id)}
          className="cursor-pointer gap-2 text-[13px] text-destructive focus:text-destructive"
        >
          <LogOut className="size-3.5" strokeWidth={1.75} />
          Sign out ({activeAccount.email})
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
