import { Mail, Moon, ShieldCheck, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { ProviderPreset, SignInFormValues } from "../types/auth.types";
import { SignInForm } from "./SignInForm";

interface AuthViewProps {
  presets: ProviderPreset[];
  isSubmitting: boolean;
  errorMessage: string | null;
  onSignIn: (values: SignInFormValues) => Promise<void>;
  onDemoSignIn: () => Promise<void>;
}

export function AuthView({
  presets,
  isSubmitting,
  errorMessage,
  onSignIn,
  onDemoSignIn,
}: AuthViewProps) {
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <main className="flex h-screen w-screen flex-col overflow-y-auto bg-background text-foreground">
      {/* Subtle 52px top bar matching workspace header rhythm */}
      <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-border px-5">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Mail className="size-4" strokeWidth={1.75} />
          </div>
          <span className="text-[14px] font-semibold tracking-tight">
            Open Mail
          </span>
        </div>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="size-8 text-muted-foreground hover:text-foreground"
              aria-label="Toggle color theme"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="size-4" strokeWidth={1.75} />
              ) : (
                <Moon className="size-4" strokeWidth={1.75} />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {resolvedTheme === "dark" ? "Switch to light" : "Switch to dark"}
          </TooltipContent>
        </Tooltip>
      </header>

      {/* Centered sign-in surface */}
      <div className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-[440px]">
          <div className="mb-6">
            <h1 className="text-[20px] font-semibold tracking-tight text-foreground">
              Sign in to your mailbox
            </h1>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Connect via IMAP & SMTP over strict TLS, or explore with the local
              demo workspace.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
            <SignInForm
              presets={presets}
              isSubmitting={isSubmitting}
              errorMessage={errorMessage}
              onSubmit={onSignIn}
              onDemoSignIn={onDemoSignIn}
            />
          </div>

          <div className="mt-4 flex items-center justify-center gap-2 text-[12px] text-muted-foreground">
            <ShieldCheck className="size-3.5 shrink-0 text-primary" strokeWidth={1.75} />
            <span>
              Passwords are stored in your OS Keyring — never in plain text.
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}
