import type { WorkspaceSnapshot } from "@/features/mail/types/mail.types";

export interface ProviderPreset {
  id: string;
  name: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  allowsLocalhost: boolean;
  helperNote: string;
}

export interface SignInFormValues {
  providerId: string;
  displayName?: string;
  email: string;
  password: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
}

export interface SignInResult {
  snapshot: WorkspaceSnapshot;
  persistedInKeyring: boolean;
  syncNote?: string | null;
}
