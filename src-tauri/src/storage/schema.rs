use rusqlite::Connection;

use crate::error::AppError;

const SCHEMA_SQL: &str = r#"
CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    provider TEXT NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('live', 'demo')),
    imap_host TEXT,
    imap_port INTEGER,
    smtp_host TEXT,
    smtp_port INTEGER,
    avatar_color TEXT NOT NULL,
    storage_used_gb REAL NOT NULL DEFAULT 0.1,
    storage_limit_gb REAL NOT NULL DEFAULT 15.0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS labels (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    UNIQUE(account_id, name)
);

CREATE TABLE IF NOT EXISTS threads (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    folder TEXT NOT NULL CHECK(folder IN ('inbox', 'snoozed', 'sent', 'drafts', 'archive', 'trash')),
    subject TEXT NOT NULL,
    snippet TEXT NOT NULL,
    is_unread INTEGER NOT NULL DEFAULT 0,
    is_starred INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    snoozed_until_label TEXT,
    snoozed_until_at TEXT,
    external_key TEXT,
    UNIQUE(account_id, external_key)
);

CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
    sender_name TEXT NOT NULL,
    sender_email TEXT NOT NULL,
    to_json TEXT NOT NULL,
    cc_json TEXT,
    sent_at TEXT NOT NULL,
    body TEXT NOT NULL,
    message_id_header TEXT,
    imap_uid INTEGER
);

CREATE TABLE IF NOT EXISTS thread_labels (
    thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
    label_id TEXT NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
    PRIMARY KEY (thread_id, label_id)
);

CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,
    message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    mime_type TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_threads_account_folder_updated
    ON threads(account_id, folder, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_thread_sent
    ON messages(thread_id, sent_at ASC);
CREATE INDEX IF NOT EXISTS idx_labels_account
    ON labels(account_id);
"#;

pub fn initialize_database(conn: &Connection) -> Result<(), AppError> {
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA foreign_keys = ON;",
    )
    .map_err(|err| AppError::Storage(format!("Failed to configure database pragmas: {err}")))?;

    conn.execute_batch(SCHEMA_SQL)
        .map_err(|err| AppError::Storage(format!("Failed to initialize database schema: {err}")))?;

    Ok(())
}
