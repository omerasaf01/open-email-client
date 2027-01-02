import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { ProviderPreset, SignInFormValues } from "../types/auth.types";

interface SignInFormProps {
  presets: ProviderPreset[];
  isSubmitting: boolean;
  errorMessage: string | null;
  onSubmit: (values: SignInFormValues) => Promise<void>;
  onDemoSignIn?: () => Promise<void>;
  submitLabel?: string;
}

export function SignInForm({
  presets,
  isSubmitting,
  errorMessage,
  onSubmit,
  onDemoSignIn,
  submitLabel = "Sign in",
}: SignInFormProps) {
  const defaultPreset = presets[0];

  const [providerId, setProviderId] = useState<string>(
    defaultPreset?.id ?? "fastmail",
  );
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [imapHost, setImapHost] = useState(defaultPreset?.imapHost ?? "");
  const [imapPort, setImapPort] = useState<number>(
    defaultPreset?.imapPort ?? 993,
  );
  const [smtpHost, setSmtpHost] = useState(defaultPreset?.smtpHost ?? "");
  const [smtpPort, setSmtpPort] = useState<number>(
    defaultPreset?.smtpPort ?? 465,
  );
  const [showServerSettings, setShowServerSettings] = useState(false);

  useEffect(() => {
    if (presets.length === 0) return;
    const current = presets.find((p) => p.id === providerId) ?? presets[0];
    if (!imapHost && current.imapHost) {
      setProviderId(current.id);
      setImapHost(current.imapHost);
      setImapPort(current.imapPort);
      setSmtpHost(current.smtpHost);
      setSmtpPort(current.smtpPort);
    }
  }, [presets, providerId, imapHost]);

  const activePreset =
    presets.find((preset) => preset.id === providerId) ?? presets[0];

  const handleSelectPreset = (preset: ProviderPreset) => {
    setProviderId(preset.id);
    setImapHost(preset.imapHost);
    setImapPort(preset.imapPort);
    setSmtpHost(preset.smtpHost);
    setSmtpPort(preset.smtpPort);
    if (preset.id === "custom") {
      setShowServerSettings(true);
    }
  };

  const canSubmit =
    !isSubmitting &&
    email.trim().length > 0 &&
    password.trim().length > 0 &&
    imapHost.trim().length > 0 &&
    smtpHost.trim().length > 0;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;

    await onSubmit({
      providerId,
      displayName: displayName.trim() || undefined,
      email: email.trim(),
      password,
      imapHost: imapHost.trim(),
      imapPort,
      smtpHost: smtpHost.trim(),
      smtpPort,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Provider presets */}
      <div>
        <div className="mb-2 text-[12px] font-medium text-muted-foreground">
          Mail provider
        </div>
        <div className="flex flex-wrap gap-1.5">
          {presets.map((preset) => {
            const isSelected = preset.id === providerId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors duration-150",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                )}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
        {activePreset?.helperNote && (
          <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
            {activePreset.helperNote}
          </p>
        )}
      </div>

      {/* Account credentials */}
      <div className="space-y-3">
        <div>
          <label
            htmlFor="signin-email"
            className="mb-1.5 block text-[12px] font-medium text-foreground"
          >
            Email address
          </label>
          <Input
            id="signin-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@domain.com"
            disabled={isSubmitting}
            className="h-9 text-[13px]"
          />
        </div>

        <div>
          <label
            htmlFor="signin-password"
            className="mb-1.5 block text-[12px] font-medium text-foreground"
          >
            App password
          </label>
          <div className="relative flex items-center">
            <Input
              id="signin-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••••••••••"
              disabled={isSubmitting}
              className="h-9 pr-9 text-[13px]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
            >
              {showPassword ? (
                <EyeOff className="size-3.5" strokeWidth={1.75} />
              ) : (
                <Eye className="size-3.5" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="signin-name"
            className="mb-1.5 block text-[12px] font-medium text-foreground"
          >
            Display name{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Input
            id="signin-name"
            type="text"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Omer Asaf"
            disabled={isSubmitting}
            className="h-9 text-[13px]"
          />
        </div>
      </div>

      {/* Collapsible IMAP/SMTP server settings */}
      <div className="rounded-lg border border-border/80 bg-muted/25">
        <button
          type="button"
          onClick={() => setShowServerSettings((prev) => !prev)}
          className="flex w-full items-center justify-between px-3 py-2 text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <span className="flex items-center gap-1.5">
            {showServerSettings ? (
              <ChevronDown className="size-3.5" strokeWidth={1.75} />
            ) : (
              <ChevronRight className="size-3.5" strokeWidth={1.75} />
            )}
            IMAP & SMTP server settings
          </span>
          <span className="tabular-nums text-[11px]">
            {imapHost || "Custom"}:{imapPort}
          </span>
        </button>

        {showServerSettings && (
          <div className="grid grid-cols-3 gap-2 border-t border-border/70 px-3 py-3">
            <div className="col-span-2">
              <label
                htmlFor="signin-imap-host"
                className="mb-1 block text-[11px] text-muted-foreground"
              >
                IMAP Host
              </label>
              <Input
                id="signin-imap-host"
                value={imapHost}
                onChange={(event) => setImapHost(event.target.value)}
                placeholder="imap.example.com"
                disabled={isSubmitting}
                className="h-8 text-[12px]"
              />
            </div>
            <div>
              <label
                htmlFor="signin-imap-port"
                className="mb-1 block text-[11px] text-muted-foreground"
              >
                Port
              </label>
              <Input
                id="signin-imap-port"
                type="number"
                value={imapPort}
                onChange={(event) =>
                  setImapPort(Number(event.target.value) || 993)
                }
                disabled={isSubmitting}
                className="h-8 tabular-nums text-[12px]"
              />
            </div>

            <div className="col-span-2">
              <label
                htmlFor="signin-smtp-host"
                className="mb-1 block text-[11px] text-muted-foreground"
              >
                SMTP Host
              </label>
              <Input
                id="signin-smtp-host"
                value={smtpHost}
                onChange={(event) => setSmtpHost(event.target.value)}
                placeholder="smtp.example.com"
                disabled={isSubmitting}
                className="h-8 text-[12px]"
              />
            </div>
            <div>
              <label
                htmlFor="signin-smtp-port"
                className="mb-1 block text-[11px] text-muted-foreground"
              >
                Port
              </label>
              <Input
                id="signin-smtp-port"
                type="number"
                value={smtpPort}
                onChange={(event) =>
                  setSmtpPort(Number(event.target.value) || 465)
                }
                disabled={isSubmitting}
                className="h-8 tabular-nums text-[12px]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Inline error feedback */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-[12px] text-destructive"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
          <span className="leading-snug">{errorMessage}</span>
        </div>
      )}

      {/* Actions */}
      <div className="space-y-2 pt-1">
        <Button
          type="submit"
          disabled={!canSubmit}
          className="h-9 w-full gap-2 text-[13px] font-medium"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" strokeWidth={1.75} />
              Verifying TLS connection...
            </>
          ) : (
            <>
              <Lock className="size-3.5" strokeWidth={1.75} />
              {submitLabel}
            </>
          )}
        </Button>

        {onDemoSignIn && (
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => void onDemoSignIn()}
            className="h-9 w-full gap-2 text-[13px]"
          >
            <Sparkles className="size-3.5 text-primary" strokeWidth={1.75} />
            Continue with Demo Workspace
          </Button>
        )}
      </div>
    </form>
  );
}
