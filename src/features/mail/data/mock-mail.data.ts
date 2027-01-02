import type { Account, MailLabel, MailThread } from "../types/mail.types";

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString();
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

function daysAgo(days: number, hour = 10, minute = 15): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

export const MOCK_ACCOUNTS: Account[] = [
  {
    id: "acc-work",
    name: "Omer Asaf",
    email: "omer@openmail.dev",
    provider: "Fastmail JMAP",
    kind: "demo",
    avatarColor: "bg-primary text-primary-foreground",
    storageUsedGb: 4.2,
    storageLimitGb: 30,
  },
  {
    id: "acc-personal",
    name: "Omer Personal",
    email: "omer.asaf@personal.me",
    provider: "Proton Bridge",
    kind: "demo",
    avatarColor: "bg-emerald-600 text-white",
    storageUsedGb: 1.8,
    storageLimitGb: 15,
  },
];

export const MOCK_LABELS: MailLabel[] = [
  { id: "lbl-eng", name: "Engineering", color: "indigo" },
  { id: "lbl-design", name: "Design", color: "violet" },
  { id: "lbl-product", name: "Product", color: "sky" },
  { id: "lbl-finance", name: "Finance", color: "emerald" },
  { id: "lbl-personal", name: "Personal", color: "amber" },
];

export const MOCK_THREADS: MailThread[] = [
  {
    id: "thr-1",
    accountId: "acc-work",
    folder: "inbox",
    subject: "Q1 Desktop Release — IMAP sync & keyboard navigation sign-off",
    snippet:
      "We wrapped up the final virtualized scroll benchmarks on Linux and macOS. Ready for your review before tagging v0.4.",
    isUnread: true,
    isStarred: true,
    labelIds: ["lbl-eng", "lbl-product"],
    updatedAt: minutesAgo(24),
    messages: [
      {
        id: "msg-101",
        sender: { name: "Elena Vance", email: "elena@openmail.dev" },
        to: [
          { name: "Omer Asaf", email: "omer@openmail.dev" },
          { name: "Marcus Chen", email: "marcus@openmail.dev" },
        ],
        sentAt: hoursAgo(4),
        body: `Hi team,

Before we cut the v0.4 release branch tomorrow morning, could we verify two remaining items on the desktop client?

1. Incremental JMAP delta sync behavior after waking from sleep on macOS & Wayland.
2. Shortcut focus trapping when the inline reply composer is expanded.

Let me know if either needs a patch before freeze.`,
        attachments: [],
      },
      {
        id: "msg-102",
        sender: { name: "Marcus Chen", email: "marcus@openmail.dev" },
        to: [
          { name: "Elena Vance", email: "elena@openmail.dev" },
          { name: "Omer Asaf", email: "omer@openmail.dev" },
        ],
        sentAt: hoursAgo(2),
        body: `Delta sync recovery after suspend is verified clean — reconnect jitter settles under 400ms and never duplicates thread entries.

I also attached the memory profile snapshot from a 25,000-message mailbox test run.`,
        attachments: [
          {
            id: "att-1",
            name: "jmap-sync-benchmark-25k.pdf",
            sizeBytes: 1_482_000,
            mimeType: "application/pdf",
          },
        ],
      },
      {
        id: "msg-103",
        sender: { name: "Elena Vance", email: "elena@openmail.dev" },
        to: [{ name: "Omer Asaf", email: "omer@openmail.dev" }],
        cc: [{ name: "Marcus Chen", email: "marcus@openmail.dev" }],
        sentAt: minutesAgo(24),
        body: `We wrapped up the final virtualized scroll benchmarks on Linux and macOS. Ready for your review before tagging v0.4.

Can you give the reading-pane typography and dark mode contrast one final pass tonight? Once you confirm, I'll publish the release notes draft.`,
        attachments: [
          {
            id: "att-2",
            name: "release-checklist-v0.4.md",
            sizeBytes: 18_420,
            mimeType: "text/markdown",
          },
        ],
      },
    ],
  },
  {
    id: "thr-2",
    accountId: "acc-work",
    folder: "inbox",
    subject: "Updated typography tokens & sidebar elevation specs",
    snippet:
      "Attached the revised Figma export with the slightly cooler sidebar surface and tabular numeral alignment.",
    isUnread: true,
    isStarred: false,
    labelIds: ["lbl-design"],
    updatedAt: hoursAgo(3),
    messages: [
      {
        id: "msg-201",
        sender: { name: "Clara Lindqvist", email: "clara@studio-north.io" },
        to: [{ name: "Omer Asaf", email: "omer@openmail.dev" }],
        sentAt: hoursAgo(3),
        body: `Hey Omer,

Attached the revised Figma export with the slightly cooler sidebar surface and tabular numeral alignment across timestamps and unread badges.

Key adjustments:
- Reading measure locked to 68ch so long newsletters never stretch edge-to-edge.
- Sidebar recessed 3% darker than the message list pane for quiet hierarchy without heavy borders.
- Selection highlights use soft full-row tint instead of left accent stripes.

Take a look whenever you have five minutes.`,
        attachments: [
          {
            id: "att-3",
            name: "open-mail-tokens-v3.fig",
            sizeBytes: 4_250_000,
            mimeType: "application/octet-stream",
          },
          {
            id: "att-4",
            name: "pane-proportions.png",
            sizeBytes: 642_000,
            mimeType: "image/png",
          },
        ],
      },
    ],
  },
  {
    id: "thr-3",
    accountId: "acc-work",
    folder: "inbox",
    subject: "Invoice #INV-2027-019 — Fastmail Business Hosting",
    snippet:
      "Your monthly workspace statement for January 2027 ($48.00) has been processed. PDF receipt attached.",
    isUnread: false,
    isStarred: false,
    labelIds: ["lbl-finance"],
    updatedAt: daysAgo(1, 16, 40),
    messages: [
      {
        id: "msg-301",
        sender: { name: "Fastmail Billing", email: "billing@fastmail.com" },
        to: [{ name: "Omer Asaf", email: "omer@openmail.dev" }],
        sentAt: daysAgo(1, 16, 40),
        body: `Hello Omer,

Thank you for using Fastmail Business. Your monthly workspace statement for January 2027 ($48.00) has been processed using the card ending in 4242.

Plan: Business Pro (4 seats)
Period: Jan 1, 2027 – Jan 31, 2027
Total charged: $48.00 USD

Your itemized PDF receipt is attached for accounting records.`,
        attachments: [
          {
            id: "att-5",
            name: "INV-2027-019.pdf",
            sizeBytes: 214_500,
            mimeType: "application/pdf",
          },
        ],
      },
    ],
  },
  {
    id: "thr-4",
    accountId: "acc-work",
    folder: "inbox",
    subject: "Re: Tauri v2 window vibrancy & native menu bar shortcuts",
    snippet:
      "Good news — keeping native Cmd/Ctrl+N outside the webview avoids any conflict with single-key Vim shortcuts.",
    isUnread: false,
    isStarred: true,
    labelIds: ["lbl-eng"],
    updatedAt: daysAgo(1, 11, 5),
    messages: [
      {
        id: "msg-401",
        sender: { name: "Omer Asaf", email: "omer@openmail.dev" },
        to: [{ name: "Devon Brooks", email: "devon@tauri-community.org" }],
        sentAt: daysAgo(2, 17, 30),
        body: `Hi Devon,

Have you run into focus-stealing issues when registering global accelerators alongside single-key shortcuts inside the React pane?`,
        attachments: [],
      },
      {
        id: "msg-402",
        sender: { name: "Devon Brooks", email: "devon@tauri-community.org" },
        to: [{ name: "Omer Asaf", email: "omer@openmail.dev" }],
        sentAt: daysAgo(1, 11, 5),
        body: `Good news — keeping native Cmd/Ctrl+N outside the webview avoids any conflict with single-key shortcuts like j/k/c/e.

Just make sure your JS keydown listener ignores events when \`document.activeElement\` is an INPUT, TEXTAREA, or contentEditable element, and whenever meta/ctrl/alt modifiers are held.`,
        attachments: [],
      },
    ],
  },
  {
    id: "thr-5",
    accountId: "acc-work",
    folder: "inbox",
    subject: "Customer feedback digest: offline search & thread density",
    snippet:
      "Three beta teams specifically praised the calm reading pane and asked for quick snooze presets in the toolbar.",
    isUnread: true,
    isStarred: false,
    labelIds: ["lbl-product"],
    updatedAt: daysAgo(2, 14, 22),
    messages: [
      {
        id: "msg-501",
        sender: { name: "Nadia Patel", email: "nadia@openmail.dev" },
        to: [{ name: "Omer Asaf", email: "omer@openmail.dev" }],
        sentAt: daysAgo(2, 14, 22),
        body: `Hi Omer,

Here is the weekly synthesis from 18 early-access desktop users:

Top highlights:
- Three beta teams specifically praised the calm reading pane and asked for quick snooze presets in the toolbar.
- 88% prefer the 3-pane horizontal split on 14" and 16" laptops over tabbed message views.
- Requests for one-click "Unread" filtering right in the message list header.

Full notes attached if you want raw quotes for the roadmap review.`,
        attachments: [
          {
            id: "att-6",
            name: "beta-feedback-week-52.csv",
            sizeBytes: 48_900,
            mimeType: "text/csv",
          },
        ],
      },
    ],
  },
  {
    id: "thr-6",
    accountId: "acc-work",
    folder: "snoozed",
    subject: "Annual security audit questionnaire — SOC 2 vendor packet",
    snippet:
      "Reminder: please return sections 4 and 7 by next Monday so we can finalize the annual compliance renewal.",
    isUnread: false,
    isStarred: false,
    labelIds: ["lbl-finance", "lbl-eng"],
    updatedAt: daysAgo(3, 9, 10),
    snoozedUntilLabel: "Next Monday, 9:00 AM",
    messages: [
      {
        id: "msg-601",
        sender: { name: "Hannah Sterling", email: "compliance@acmecorp.com" },
        to: [{ name: "Omer Asaf", email: "omer@openmail.dev" }],
        sentAt: daysAgo(3, 9, 10),
        body: `Hi Omer,

Reminder: please return sections 4 and 7 by next Monday so we can finalize the annual compliance renewal.

No rush before then — let me know if your security team needs updated encryption diagrams.`,
        attachments: [],
      },
    ],
  },
  {
    id: "thr-7",
    accountId: "acc-work",
    folder: "sent",
    subject: "Architecture proposal: Feature-sliced UI + Rust IMAP bridge",
    snippet:
      "Sharing the clean separation between our mail repository interface and the React workspace hooks.",
    isUnread: false,
    isStarred: false,
    labelIds: ["lbl-eng"],
    updatedAt: daysAgo(2, 19, 12),
    messages: [
      {
        id: "msg-701",
        sender: { name: "Omer Asaf", email: "omer@openmail.dev" },
        to: [
          { name: "Elena Vance", email: "elena@openmail.dev" },
          { name: "Marcus Chen", email: "marcus@openmail.dev" },
        ],
        sentAt: daysAgo(2, 19, 12),
        body: `Team,

Sharing the clean separation between our \`MailRepository\` interface and the React workspace hooks.

By keeping UI state pure and isolating data access behind repository adapters, we can iterate on the entire desktop interface now and plug in Tauri IPC commands without touching a single view component.`,
        attachments: [],
      },
    ],
  },
  {
    id: "thr-8",
    accountId: "acc-work",
    folder: "drafts",
    subject: "Release notes draft — Open Mail v0.4",
    snippet:
      "Highlights include resizable 3-pane desktop layout, keyboard-first triage, and dark mode polish...",
    isUnread: false,
    isStarred: false,
    labelIds: ["lbl-product"],
    updatedAt: daysAgo(1, 20, 45),
    messages: [
      {
        id: "msg-801",
        sender: { name: "Omer Asaf", email: "omer@openmail.dev" },
        to: [{ name: "Open Mail Beta", email: "beta@openmail.dev" }],
        sentAt: daysAgo(1, 20, 45),
        body: `Highlights include resizable 3-pane desktop layout, keyboard-first triage, and dark mode polish.

[TODO: Add benchmark numbers from Marcus before sending]`,
        attachments: [],
      },
    ],
  },
  {
    id: "thr-9",
    accountId: "acc-work",
    folder: "archive",
    subject: "Domain renewal confirmation: openmail.dev",
    snippet:
      "Your domain openmail.dev has been renewed for 2 additional years through 2029.",
    isUnread: false,
    isStarred: false,
    labelIds: ["lbl-finance"],
    updatedAt: daysAgo(6, 13, 0),
    messages: [
      {
        id: "msg-901",
        sender: { name: "Cloudflare Registrar", email: "noreply@cloudflare.com" },
        to: [{ name: "Omer Asaf", email: "omer@openmail.dev" }],
        sentAt: daysAgo(6, 13, 0),
        body: `Your domain openmail.dev has been renewed for 2 additional years through January 2029. DNSSEC remains active and no action is required.`,
        attachments: [],
      },
    ],
  },
  {
    id: "thr-10",
    accountId: "acc-work",
    folder: "trash",
    subject: "Webinar invite: Scaling legacy SOAP services in 2027",
    snippet:
      "Join our 60-minute live panel on migrating enterprise XML endpoints.",
    isUnread: false,
    isStarred: false,
    labelIds: [],
    updatedAt: daysAgo(7, 8, 15),
    messages: [
      {
        id: "msg-1001",
        sender: { name: "Enterprise Digest", email: "events@legacy-news.example" },
        to: [{ name: "Omer Asaf", email: "omer@openmail.dev" }],
        sentAt: daysAgo(7, 8, 15),
        body: `Join our 60-minute live panel on migrating enterprise XML endpoints. Unsubscribe anytime from your preferences center.`,
        attachments: [],
      },
    ],
  },
  {
    id: "thr-11",
    accountId: "acc-personal",
    folder: "inbox",
    subject: "Weekend cabin reservation confirmed — Sapanca Lake House",
    snippet:
      "Check-in opens Friday at 3:00 PM. Door keypad code and directions are included below.",
    isUnread: true,
    isStarred: true,
    labelIds: ["lbl-personal"],
    updatedAt: hoursAgo(5),
    messages: [
      {
        id: "msg-1101",
        sender: { name: "Deniz Kaya", email: "deniz@lakehouse.stay" },
        to: [{ name: "Omer Asaf", email: "omer.asaf@personal.me" }],
        sentAt: hoursAgo(5),
        body: `Merhaba Omer,

Your reservation for Friday through Sunday is confirmed. Check-in opens Friday at 3:00 PM.

Fireplace wood and espresso beans are stocked in the pantry. Let me know if you need an early check-in!`,
        attachments: [
          {
            id: "att-7",
            name: "arrival-directions.pdf",
            sizeBytes: 380_000,
            mimeType: "application/pdf",
          },
        ],
      },
    ],
  },
  {
    id: "thr-12",
    accountId: "acc-personal",
    folder: "inbox",
    subject: "Flight itinerary: IST → ZRH (Confirmation #TK8942)",
    snippet:
      "Your boarding pass will be available 24 hours prior to departure. Seat 14A confirmed.",
    isUnread: false,
    isStarred: false,
    labelIds: ["lbl-personal"],
    updatedAt: daysAgo(3, 15, 30),
    messages: [
      {
        id: "msg-1201",
        sender: { name: "Turkish Airlines", email: "reservations@thy.com" },
        to: [{ name: "Omer Asaf", email: "omer.asaf@personal.me" }],
        sentAt: daysAgo(3, 15, 30),
        body: `Passenger: Omer Asaf
Route: Istanbul (IST) → Zurich (ZRH)
Seat: 14A (Window)

Your boarding pass will be available 24 hours prior to departure.`,
        attachments: [],
      },
    ],
  },
];
