import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ProviderPreset, SignInFormValues } from "../types/auth.types";
import { SignInForm } from "./SignInForm";

interface AddAccountDialogProps {
  open: boolean;
  presets: ProviderPreset[];
  isSubmitting: boolean;
  errorMessage: string | null;
  onOpenChange: (open: boolean) => void;
  onSignIn: (values: SignInFormValues) => Promise<void>;
}

export function AddAccountDialog({
  open,
  presets,
  isSubmitting,
  errorMessage,
  onOpenChange,
  onSignIn,
}: AddAccountDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold">
            Add email account
          </DialogTitle>
          <DialogDescription className="text-[12px]">
            Verify IMAP & SMTP credentials over TLS and store secrets in your OS
            Keyring.
          </DialogDescription>
        </DialogHeader>

        <SignInForm
          presets={presets}
          isSubmitting={isSubmitting}
          errorMessage={errorMessage}
          onSubmit={onSignIn}
          submitLabel="Connect account"
        />
      </DialogContent>
    </Dialog>
  );
}
