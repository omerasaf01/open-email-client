use std::collections::HashMap;
use std::path::Path;

use chrono::{DateTime, Duration, Utc};
use rusqlite::{Connection, OptionalExtension, params};
use uuid::Uuid;

use crate::error::AppError;
use crate::models::mail::{
    Account, AccountKind, Attachment, AttachmentInput, FolderCounts, MailLabel, MailMessage,
    MailThread, Participant, WorkspaceSnapshot,
};
use crate::security::validation::{
    escape_sql_like, sanitize_filename, validate_attachment_size, validate_folder,
};

use super::schema::initialize_database;

#[derive(Debug, Clone)]
pub struct NewMessageRecord {
    pub sender: Participant,
    pub to: Vec<Participant>,
    pub cc: Vec<Participant>,
    pub sent_at: String,
    pub body: String,
    pub attachments: Vec<AttachmentInput>,
    pub message_id_header: Option<String>,
    pub imap_uid: Option<u32>,
}

#[derive(Debug, Clone)]
pub struct SyncedThreadInput {
    pub external_key: String,
    pub folder: String,
    pub subject: String,
    pub is_unread: bool,
    pub is_starred: bool,
    pub message: NewMessageRecord,
}

pub struct MailStorage {
    conn: Connection,
}

impl MailStorage {
    pub fn open(db_path: &Path) -> Result<Self, AppError> {
        if let Some(parent) = db_path.parent() {
            std::fs::create_dir_all(parent).map_err(|err| {
                AppError::Storage(format!("Could not create app data directory: {err}"))
            })?;
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                let _ = std::fs::set_permissions(parent, std::fs::Permissions::from_mode(0o700));
            }
        }

        let conn = Connection::open(db_path)
            .map_err(|err| AppError::Storage(format!("Could not open database: {err}")))?;
        initialize_database(&conn)?;

        #[cfg(unix)]
        if db_path.exists() {
            use std::os::unix::fs::PermissionsExt;
            let _ = std::fs::set_permissions(db_path, std::fs::Permissions::from_mode(0o600));
        }

        Ok(Self { conn })
    }

    #[cfg(test)]
    pub fn open_in_memory() -> Result<Self, AppError> {
        let conn = Connection::open_in_memory()
            .map_err(|err| AppError::Storage(format!("Failed to open memory db: {err}")))?;
        initialize_database(&conn)?;
        Ok(Self { conn })
    }

    pub fn list_accounts(&self) -> Result<Vec<Account>, AppError> {
        let mut stmt = self
            .conn
            .prepare(
                "SELECT id, name, email, provider, kind, imap_host, imap_port, smtp_host, smtp_port,
                        avatar_color, storage_used_gb, storage_limit_gb
                 FROM accounts
                 ORDER BY created_at ASC",
            )
            .map_err(|err| AppError::Storage(err.to_string()))?;

        let rows = stmt
            .query_map([], map_account_row)
            .map_err(|err| AppError::Storage(err.to_string()))?;

        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|err| AppError::Storage(err.to_string()))
    }

    pub fn get_account(&self, account_id: &str) -> Result<Account, AppError> {
        self.conn
            .query_row(
                "SELECT id, name, email, provider, kind, imap_host, imap_port, smtp_host, smtp_port,
                        avatar_color, storage_used_gb, storage_limit_gb
                 FROM accounts WHERE id = ?1",
                params![account_id],
                map_account_row,
            )
            .optional()
            .map_err(|err| AppError::Storage(err.to_string()))?
            .ok_or_else(|| AppError::NotFound("Account was not found.".into()))
    }

    pub fn upsert_live_account(
        &mut self,
        name: &str,
        email: &str,
        provider: &str,
        imap_host: &str,
        imap_port: u16,
        smtp_host: &str,
        smtp_port: u16,
    ) -> Result<Account, AppError> {
        let existing: Option<String> = self
            .conn
            .query_row(
                "SELECT id FROM accounts WHERE email = ?1",
                params![email],
                |row| row.get(0),
            )
            .optional()
            .map_err(|err| AppError::Storage(err.to_string()))?;

        let now = Utc::now().to_rfc3339();

        let account_id = if let Some(id) = existing {
            self.conn
                .execute(
                    "UPDATE accounts
                     SET name = ?1, provider = ?2, kind = 'live',
                         imap_host = ?3, imap_port = ?4, smtp_host = ?5, smtp_port = ?6
                     WHERE id = ?7",
                    params![
                        name,
                        provider,
                        imap_host,
                        i64::from(imap_port),
                        smtp_host,
                        i64::from(smtp_port),
                        id
                    ],
                )
                .map_err(|err| AppError::Storage(err.to_string()))?;
            id
        } else {
            let id = format!("acc-{}", Uuid::new_v4());
            self.conn
                .execute(
                    "INSERT INTO accounts (
                        id, name, email, provider, kind, imap_host, imap_port, smtp_host, smtp_port,
                        avatar_color, storage_used_gb, storage_limit_gb, created_at
                    ) VALUES (?1, ?2, ?3, ?4, 'live', ?5, ?6, ?7, ?8, 'bg-primary text-primary-foreground', 0.2, 15.0, ?9)",
                    params![
                        id,
                        name,
                        email,
                        provider,
                        imap_host,
                        i64::from(imap_port),
                        smtp_host,
                        i64::from(smtp_port),
                        now
                    ],
                )
                .map_err(|err| AppError::Storage(err.to_string()))?;
            self.seed_default_labels(&id)?;
            id
        };

        self.get_account(&account_id)
    }

    pub fn ensure_demo_account(&mut self) -> Result<Account, AppError> {
        if let Some(existing) = self
            .conn
            .query_row(
                "SELECT id FROM accounts WHERE kind = 'demo' LIMIT 1",
                [],
                |row| row.get::<_, String>(0),
            )
            .optional()
            .map_err(|err| AppError::Storage(err.to_string()))?
        {
            return self.get_account(&existing);
        }

        let account_id = "acc-demo".to_string();
        let now = Utc::now();
        self.conn
            .execute(
                "INSERT INTO accounts (
                    id, name, email, provider, kind, imap_host, imap_port, smtp_host, smtp_port,
                    avatar_color, storage_used_gb, storage_limit_gb, created_at
                ) VALUES (?1, 'Omer Asaf', 'omer@openmail.dev', 'Demo Workspace', 'demo', NULL, NULL, NULL, NULL,
                          'bg-primary text-primary-foreground', 4.2, 30.0, ?2)",
                params![account_id, now.to_rfc3339()],
            )
            .map_err(|err| AppError::Storage(err.to_string()))?;

        self.seed_default_labels(&account_id)?;
        self.seed_demo_threads(&account_id, now)?;
        self.get_account(&account_id)
    }

    pub fn delete_account(&mut self, account_id: &str) -> Result<(), AppError> {
        let deleted = self
            .conn
            .execute("DELETE FROM accounts WHERE id = ?1", params![account_id])
            .map_err(|err| AppError::Storage(err.to_string()))?;

        if deleted == 0 {
            return Err(AppError::NotFound("Account was not found.".into()));
        }
        Ok(())
    }

    pub fn get_workspace_snapshot(&mut self, account_id: &str) -> Result<WorkspaceSnapshot, AppError> {
        let account = self.get_account(account_id)?;
        self.unsnooze_due_threads(account_id)?;
        let accounts = self.list_accounts()?;
        let labels = self.list_labels(account_id)?;
        let threads = self.list_threads(account_id, None, None, false, None)?;
        let folder_counts = compute_folder_counts(&threads);
        let label_counts = compute_label_counts(&labels, &threads);

        Ok(WorkspaceSnapshot {
            account,
            accounts,
            labels,
            threads,
            folder_counts,
            label_counts,
        })
    }

    pub fn list_labels(&self, account_id: &str) -> Result<Vec<MailLabel>, AppError> {
        let mut stmt = self
            .conn
            .prepare("SELECT id, name, color FROM labels WHERE account_id = ?1 ORDER BY rowid ASC")
            .map_err(|err| AppError::Storage(err.to_string()))?;

        let rows = stmt
            .query_map(params![account_id], |row| {
                Ok(MailLabel {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    color: row.get(2)?,
                })
            })
            .map_err(|err| AppError::Storage(err.to_string()))?;

        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|err| AppError::Storage(err.to_string()))
    }

    pub fn create_label(
        &mut self,
        account_id: &str,
        name: &str,
        color: &str,
    ) -> Result<MailLabel, AppError> {
        let _ = self.get_account(account_id)?;
        let id = format!("lbl-{}", Uuid::new_v4());
        self.conn
            .execute(
                "INSERT INTO labels (id, account_id, name, color) VALUES (?1, ?2, ?3, ?4)",
                params![id, account_id, name, color],
            )
            .map_err(|err| {
                if err.to_string().contains("UNIQUE") {
                    AppError::Validation("A label with that name already exists.".into())
                } else {
                    AppError::Storage(err.to_string())
                }
            })?;

        Ok(MailLabel {
            id,
            name: name.to_string(),
            color: color.to_string(),
        })
    }

    pub fn delete_label(&mut self, account_id: &str, label_id: &str) -> Result<(), AppError> {
        let deleted = self
            .conn
            .execute(
                "DELETE FROM labels WHERE id = ?1 AND account_id = ?2",
                params![label_id, account_id],
            )
            .map_err(|err| AppError::Storage(err.to_string()))?;
        if deleted == 0 {
            return Err(AppError::NotFound("Label was not found.".into()));
        }
        Ok(())
    }

    pub fn list_threads(
        &self,
        account_id: &str,
        folder: Option<&str>,
        label_id: Option<&str>,
        unread_only: bool,
        search_query: Option<&str>,
    ) -> Result<Vec<MailThread>, AppError> {
        let mut sql = String::from(
            "SELECT DISTINCT t.id, t.account_id, t.folder, t.subject, t.snippet,
                    t.is_unread, t.is_starred, t.updated_at, t.snoozed_until_label
             FROM threads t",
        );

        let mut conditions = vec!["t.account_id = ?1".to_string()];
        let mut bind_values: Vec<rusqlite::types::Value> =
            vec![rusqlite::types::Value::Text(account_id.to_string())];

        if let Some(lbl) = label_id {
            sql.push_str(" INNER JOIN thread_labels tl ON tl.thread_id = t.id");
            bind_values.push(rusqlite::types::Value::Text(lbl.to_string()));
            conditions.push(format!("tl.label_id = ?{} AND t.folder != 'trash'", bind_values.len()));
        } else if let Some(fld) = folder {
            if fld == "starred" {
                conditions.push("t.is_starred = 1 AND t.folder != 'trash'".to_string());
            } else {
                let valid = validate_folder(fld)?;
                bind_values.push(rusqlite::types::Value::Text(valid));
                conditions.push(format!("t.folder = ?{}", bind_values.len()));
            }
        }

        if unread_only {
            conditions.push("t.is_unread = 1".to_string());
        }

        if let Some(raw_query) = search_query {
            let trimmed = raw_query.trim();
            if !trimmed.is_empty() {
                let pattern = format!("%{}%", escape_sql_like(trimmed));
                bind_values.push(rusqlite::types::Value::Text(pattern));
                let idx = bind_values.len();
                conditions.push(format!(
                    "(t.subject LIKE ?{idx} ESCAPE '\\' OR EXISTS (
                        SELECT 1 FROM messages m
                        WHERE m.thread_id = t.id
                          AND (
                            m.sender_name LIKE ?{idx} ESCAPE '\\'
                            OR m.sender_email LIKE ?{idx} ESCAPE '\\'
                            OR m.body LIKE ?{idx} ESCAPE '\\'
                          )
                    ))"
                ));
            }
        }

        sql.push_str(" WHERE ");
        sql.push_str(&conditions.join(" AND "));
        sql.push_str(" ORDER BY t.updated_at DESC");

        let mut stmt = self
            .conn
            .prepare(&sql)
            .map_err(|err| AppError::Storage(err.to_string()))?;

        let rows = stmt
            .query_map(rusqlite::params_from_iter(bind_values.iter()), |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, String>(3)?,
                    row.get::<_, String>(4)?,
                    row.get::<_, i64>(5)? != 0,
                    row.get::<_, i64>(6)? != 0,
                    row.get::<_, String>(7)?,
                    row.get::<_, Option<String>>(8)?,
                ))
            })
            .map_err(|err| AppError::Storage(err.to_string()))?;

        let mut threads = Vec::new();
        for row in rows {
            let (
                id,
                acc_id,
                fld,
                subject,
                snippet,
                is_unread,
                is_starred,
                updated_at,
                snoozed_until_label,
            ) = row.map_err(|err| AppError::Storage(err.to_string()))?;

            let label_ids = self.get_thread_label_ids(&id)?;
            let messages = self.get_thread_messages(&id)?;

            threads.push(MailThread {
                id,
                account_id: acc_id,
                folder: fld,
                subject,
                snippet,
                is_unread,
                is_starred,
                label_ids,
                updated_at,
                snoozed_until_label,
                messages,
            });
        }

        Ok(threads)
    }

    pub fn get_thread(&self, account_id: &str, thread_id: &str) -> Result<MailThread, AppError> {
        let row = self
            .conn
            .query_row(
                "SELECT id, account_id, folder, subject, snippet, is_unread, is_starred, updated_at, snoozed_until_label
                 FROM threads WHERE id = ?1 AND account_id = ?2",
                params![thread_id, account_id],
                |row| {
                    Ok((
                        row.get::<_, String>(0)?,
                        row.get::<_, String>(1)?,
                        row.get::<_, String>(2)?,
                        row.get::<_, String>(3)?,
                        row.get::<_, String>(4)?,
                        row.get::<_, i64>(5)? != 0,
                        row.get::<_, i64>(6)? != 0,
                        row.get::<_, String>(7)?,
                        row.get::<_, Option<String>>(8)?,
                    ))
                },
            )
            .optional()
            .map_err(|err| AppError::Storage(err.to_string()))?
            .ok_or_else(|| AppError::NotFound("Conversation was not found.".into()))?;

        let label_ids = self.get_thread_label_ids(&row.0)?;
        let messages = self.get_thread_messages(&row.0)?;

        Ok(MailThread {
            id: row.0,
            account_id: row.1,
            folder: row.2,
            subject: row.3,
            snippet: row.4,
            is_unread: row.5,
            is_starred: row.6,
            label_ids,
            updated_at: row.7,
            snoozed_until_label: row.8,
            messages,
        })
    }

    pub fn mark_thread_read(
        &mut self,
        account_id: &str,
        thread_id: &str,
        is_unread: bool,
    ) -> Result<(), AppError> {
        let updated = self
            .conn
            .execute(
                "UPDATE threads SET is_unread = ?1 WHERE id = ?2 AND account_id = ?3",
                params![i64::from(is_unread), thread_id, account_id],
            )
            .map_err(|err| AppError::Storage(err.to_string()))?;

        if updated == 0 {
            return Err(AppError::NotFound("Conversation was not found.".into()));
        }
        Ok(())
    }

    pub fn toggle_thread_star(&mut self, account_id: &str, thread_id: &str) -> Result<bool, AppError> {
        let current: i64 = self
            .conn
            .query_row(
                "SELECT is_starred FROM threads WHERE id = ?1 AND account_id = ?2",
                params![thread_id, account_id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|err| AppError::Storage(err.to_string()))?
            .ok_or_else(|| AppError::NotFound("Conversation was not found.".into()))?;

        let next = current == 0;
        self.conn
            .execute(
                "UPDATE threads SET is_starred = ?1 WHERE id = ?2 AND account_id = ?3",
                params![i64::from(next), thread_id, account_id],
            )
            .map_err(|err| AppError::Storage(err.to_string()))?;

        Ok(next)
    }

    pub fn move_thread_folder(
        &mut self,
        account_id: &str,
        thread_id: &str,
        target_folder: &str,
    ) -> Result<(), AppError> {
        let folder = validate_folder(target_folder)?;
        let updated = self
            .conn
            .execute(
                "UPDATE threads
                 SET folder = ?1, snoozed_until_label = NULL, snoozed_until_at = NULL
                 WHERE id = ?2 AND account_id = ?3",
                params![folder, thread_id, account_id],
            )
            .map_err(|err| AppError::Storage(err.to_string()))?;

        if updated == 0 {
            return Err(AppError::NotFound("Conversation was not found.".into()));
        }
        Ok(())
    }

    pub fn snooze_thread(
        &mut self,
        account_id: &str,
        thread_id: &str,
        snoozed_until_label: &str,
        snoozed_until_at: Option<&str>,
    ) -> Result<(), AppError> {
        let due_iso = match snoozed_until_at {
            Some(iso) => DateTime::parse_from_rfc3339(iso)
                .map(|dt| dt.with_timezone(&Utc).to_rfc3339())
                .map_err(|_| AppError::Validation("Invalid snooze timestamp.".into()))?,
            None => (Utc::now() + Duration::hours(4)).to_rfc3339(),
        };

        let updated = self
            .conn
            .execute(
                "UPDATE threads
                 SET folder = 'snoozed', snoozed_until_label = ?1, snoozed_until_at = ?2
                 WHERE id = ?3 AND account_id = ?4",
                params![snoozed_until_label, due_iso, thread_id, account_id],
            )
            .map_err(|err| AppError::Storage(err.to_string()))?;

        if updated == 0 {
            return Err(AppError::NotFound("Conversation was not found.".into()));
        }
        Ok(())
    }

    pub fn delete_thread_permanently(
        &mut self,
        account_id: &str,
        thread_id: &str,
    ) -> Result<(), AppError> {
        let deleted = self
            .conn
            .execute(
                "DELETE FROM threads WHERE id = ?1 AND account_id = ?2",
                params![thread_id, account_id],
            )
            .map_err(|err| AppError::Storage(err.to_string()))?;
        if deleted == 0 {
            return Err(AppError::NotFound("Conversation was not found.".into()));
        }
        Ok(())
    }

    pub fn toggle_thread_label(
        &mut self,
        account_id: &str,
        thread_id: &str,
        label_id: &str,
    ) -> Result<Vec<String>, AppError> {
        let _ = self.get_thread(account_id, thread_id)?;
        let label_exists: Option<String> = self
            .conn
            .query_row(
                "SELECT id FROM labels WHERE id = ?1 AND account_id = ?2",
                params![label_id, account_id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|err| AppError::Storage(err.to_string()))?;
        if label_exists.is_none() {
            return Err(AppError::NotFound("Label was not found.".into()));
        }

        let exists: Option<i64> = self
            .conn
            .query_row(
                "SELECT 1 FROM thread_labels WHERE thread_id = ?1 AND label_id = ?2",
                params![thread_id, label_id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|err| AppError::Storage(err.to_string()))?;

        if exists.is_some() {
            self.conn
                .execute(
                    "DELETE FROM thread_labels WHERE thread_id = ?1 AND label_id = ?2",
                    params![thread_id, label_id],
                )
                .map_err(|err| AppError::Storage(err.to_string()))?;
        } else {
            self.conn
                .execute(
                    "INSERT INTO thread_labels (thread_id, label_id) VALUES (?1, ?2)",
                    params![thread_id, label_id],
                )
                .map_err(|err| AppError::Storage(err.to_string()))?;
        }

        self.get_thread_label_ids(thread_id)
    }

    pub fn create_thread_with_message(
        &mut self,
        account_id: &str,
        folder: &str,
        subject: &str,
        is_unread: bool,
        is_starred: bool,
        message: NewMessageRecord,
        external_key: Option<&str>,
    ) -> Result<MailThread, AppError> {
        let valid_folder = validate_folder(folder)?;
        let thread_id = format!("thr-{}", Uuid::new_v4());
        let snippet = build_snippet(&message.body);

        let tx = self
            .conn
            .transaction()
            .map_err(|err| AppError::Storage(err.to_string()))?;

        tx.execute(
            "INSERT INTO threads (
                id, account_id, folder, subject, snippet, is_unread, is_starred,
                updated_at, snoozed_until_label, snoozed_until_at, external_key
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, NULL, NULL, ?9)",
            params![
                thread_id,
                account_id,
                valid_folder,
                subject,
                snippet,
                i64::from(is_unread),
                i64::from(is_starred),
                message.sent_at,
                external_key
            ],
        )
        .map_err(|err| AppError::Storage(err.to_string()))?;

        insert_message_tx(&tx, &thread_id, &message)?;

        tx.commit()
            .map_err(|err| AppError::Storage(err.to_string()))?;

        self.get_thread(account_id, &thread_id)
    }

    pub fn append_message_to_thread(
        &mut self,
        account_id: &str,
        thread_id: &str,
        message: NewMessageRecord,
    ) -> Result<MailThread, AppError> {
        let _ = self.get_thread(account_id, thread_id)?;
        let snippet = build_snippet(&message.body);

        let tx = self
            .conn
            .transaction()
            .map_err(|err| AppError::Storage(err.to_string()))?;

        insert_message_tx(&tx, thread_id, &message)?;

        tx.execute(
            "UPDATE threads SET snippet = ?1, updated_at = ?2, is_unread = 0 WHERE id = ?3 AND account_id = ?4",
            params![snippet, message.sent_at, thread_id, account_id],
        )
        .map_err(|err| AppError::Storage(err.to_string()))?;

        tx.commit()
            .map_err(|err| AppError::Storage(err.to_string()))?;

        self.get_thread(account_id, thread_id)
    }

    pub fn upsert_synced_threads(
        &mut self,
        account_id: &str,
        items: &[SyncedThreadInput],
    ) -> Result<usize, AppError> {
        let mut inserted_count = 0usize;

        for item in items {
            let existing: Option<String> = self
                .conn
                .query_row(
                    "SELECT id FROM threads WHERE account_id = ?1 AND external_key = ?2",
                    params![account_id, item.external_key],
                    |row| row.get(0),
                )
                .optional()
                .map_err(|err| AppError::Storage(err.to_string()))?;

            if let Some(thread_id) = existing {
                self.conn
                    .execute(
                        "UPDATE threads SET is_unread = ?1, is_starred = ?2 WHERE id = ?3",
                        params![
                            i64::from(item.is_unread),
                            i64::from(item.is_starred),
                            thread_id
                        ],
                    )
                    .map_err(|err| AppError::Storage(err.to_string()))?;
            } else {
                let _ = self.create_thread_with_message(
                    account_id,
                    &item.folder,
                    &item.subject,
                    item.is_unread,
                    item.is_starred,
                    item.message.clone(),
                    Some(&item.external_key),
                )?;
                inserted_count += 1;
            }
        }

        Ok(inserted_count)
    }

    fn unsnooze_due_threads(&mut self, account_id: &str) -> Result<(), AppError> {
        let now_iso = Utc::now().to_rfc3339();
        self.conn
            .execute(
                "UPDATE threads
                 SET folder = 'inbox', is_unread = 1, snoozed_until_label = NULL, snoozed_until_at = NULL
                 WHERE account_id = ?1 AND folder = 'snoozed' AND snoozed_until_at IS NOT NULL AND snoozed_until_at <= ?2",
                params![account_id, now_iso],
            )
            .map_err(|err| AppError::Storage(err.to_string()))?;
        Ok(())
    }

    fn get_thread_label_ids(&self, thread_id: &str) -> Result<Vec<String>, AppError> {
        let mut stmt = self
            .conn
            .prepare("SELECT label_id FROM thread_labels WHERE thread_id = ?1")
            .map_err(|err| AppError::Storage(err.to_string()))?;
        let rows = stmt
            .query_map(params![thread_id], |row| row.get::<_, String>(0))
            .map_err(|err| AppError::Storage(err.to_string()))?;

        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|err| AppError::Storage(err.to_string()))
    }

    fn get_thread_messages(&self, thread_id: &str) -> Result<Vec<MailMessage>, AppError> {
        let mut stmt = self
            .conn
            .prepare(
                "SELECT id, sender_name, sender_email, to_json, cc_json, sent_at, body, message_id_header
                 FROM messages WHERE thread_id = ?1 ORDER BY sent_at ASC",
            )
            .map_err(|err| AppError::Storage(err.to_string()))?;

        let rows = stmt
            .query_map(params![thread_id], |row| {
                let id: String = row.get(0)?;
                let sender_name: String = row.get(1)?;
                let sender_email: String = row.get(2)?;
                let to_json: String = row.get(3)?;
                let cc_json: Option<String> = row.get(4)?;
                let sent_at: String = row.get(5)?;
                let body: String = row.get(6)?;
                let message_id_header: Option<String> = row.get(7)?;
                Ok((
                    id,
                    sender_name,
                    sender_email,
                    to_json,
                    cc_json,
                    sent_at,
                    body,
                    message_id_header,
                ))
            })
            .map_err(|err| AppError::Storage(err.to_string()))?;

        let mut messages = Vec::new();
        for row in rows {
            let (
                id,
                sender_name,
                sender_email,
                to_json,
                cc_json,
                sent_at,
                body,
                message_id_header,
            ) = row.map_err(|err| AppError::Storage(err.to_string()))?;

            let to: Vec<Participant> = serde_json::from_str(&to_json).unwrap_or_default();
            let cc: Option<Vec<Participant>> = cc_json
                .as_deref()
                .and_then(|raw| serde_json::from_str(raw).ok());
            let attachments = self.get_message_attachments(&id)?;

            messages.push(MailMessage {
                id,
                sender: Participant {
                    name: sender_name,
                    email: sender_email,
                },
                to,
                cc,
                sent_at,
                body,
                attachments,
                message_id_header,
            });
        }
        Ok(messages)
    }

    fn get_message_attachments(&self, message_id: &str) -> Result<Vec<Attachment>, AppError> {
        let mut stmt = self
            .conn
            .prepare("SELECT id, name, size_bytes, mime_type FROM attachments WHERE message_id = ?1")
            .map_err(|err| AppError::Storage(err.to_string()))?;

        let rows = stmt
            .query_map(params![message_id], |row| {
                let raw_size: i64 = row.get(2)?;
                Ok(Attachment {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    size_bytes: u64::try_from(raw_size).unwrap_or(0),
                    mime_type: row.get(3)?,
                })
            })
            .map_err(|err| AppError::Storage(err.to_string()))?;

        rows.collect::<Result<Vec<_>, _>>()
            .map_err(|err| AppError::Storage(err.to_string()))
    }

    fn seed_default_labels(&mut self, account_id: &str) -> Result<(), AppError> {
        let defaults = [
            ("Engineering", "indigo"),
            ("Design", "violet"),
            ("Product", "sky"),
            ("Finance", "emerald"),
            ("Personal", "amber"),
        ];

        for (name, color) in defaults {
            let id = format!("lbl-{}-{}", account_id, name.to_lowercase());
            self.conn
                .execute(
                    "INSERT OR IGNORE INTO labels (id, account_id, name, color) VALUES (?1, ?2, ?3, ?4)",
                    params![id, account_id, name, color],
                )
                .map_err(|err| AppError::Storage(err.to_string()))?;
        }
        Ok(())
    }

    fn seed_demo_threads(&mut self, account_id: &str, now: DateTime<Utc>) -> Result<(), AppError> {
        let eng_id = format!("lbl-{account_id}-engineering");
        let design_id = format!("lbl-{account_id}-design");
        let product_id = format!("lbl-{account_id}-product");
        let finance_id = format!("lbl-{account_id}-finance");

        // 1. Multi-message unread starred Inbox thread
        let t1 = self.create_thread_with_message(
            account_id,
            "inbox",
            "Q1 Desktop Release — IMAP sync & keyboard navigation sign-off",
            true,
            true,
            NewMessageRecord {
                sender: Participant {
                    name: "Elena Vance".into(),
                    email: "elena@openmail.dev".into(),
                },
                to: vec![
                    Participant {
                        name: "Omer Asaf".into(),
                        email: "omer@openmail.dev".into(),
                    },
                    Participant {
                        name: "Marcus Chen".into(),
                        email: "marcus@openmail.dev".into(),
                    },
                ],
                cc: vec![],
                sent_at: (now - Duration::hours(4)).to_rfc3339(),
                body: "Hi team,\n\nBefore we cut the v0.4 release branch tomorrow morning, could we verify incremental IMAP delta sync after waking from sleep on Linux & macOS?".into(),
                attachments: vec![],
                message_id_header: Some("<demo-101@openmail.dev>".into()),
                imap_uid: None,
            },
            Some("demo-thr-1"),
        )?;
        let _ = self.append_message_to_thread(
            account_id,
            &t1.id,
            NewMessageRecord {
                sender: Participant {
                    name: "Marcus Chen".into(),
                    email: "marcus@openmail.dev".into(),
                },
                to: vec![
                    Participant {
                        name: "Elena Vance".into(),
                        email: "elena@openmail.dev".into(),
                    },
                    Participant {
                        name: "Omer Asaf".into(),
                        email: "omer@openmail.dev".into(),
                    },
                ],
                cc: vec![],
                sent_at: (now - Duration::hours(2)).to_rfc3339(),
                body: "Delta sync recovery after suspend is verified clean — reconnect jitter settles under 400ms and never duplicates thread entries.".into(),
                attachments: vec![AttachmentInput {
                    name: "imap-sync-benchmark-25k.pdf".into(),
                    size_bytes: 1_482_000,
                    mime_type: "application/pdf".into(),
                }],
                message_id_header: Some("<demo-102@openmail.dev>".into()),
                imap_uid: None,
            },
        )?;
        let _ = self.append_message_to_thread(
            account_id,
            &t1.id,
            NewMessageRecord {
                sender: Participant {
                    name: "Elena Vance".into(),
                    email: "elena@openmail.dev".into(),
                },
                to: vec![Participant {
                    name: "Omer Asaf".into(),
                    email: "omer@openmail.dev".into(),
                }],
                cc: vec![Participant {
                    name: "Marcus Chen".into(),
                    email: "marcus@openmail.dev".into(),
                }],
                sent_at: (now - Duration::minutes(24)).to_rfc3339(),
                body: "We wrapped up the final virtualized scroll benchmarks on Linux and macOS. Ready for your review before tagging v0.4.\n\nCan you give the reading-pane typography and dark mode contrast one final pass tonight?".into(),
                attachments: vec![AttachmentInput {
                    name: "release-checklist-v0.4.md".into(),
                    size_bytes: 18_420,
                    mime_type: "text/markdown".into(),
                }],
                message_id_header: Some("<demo-103@openmail.dev>".into()),
                imap_uid: None,
            },
        )?;
        self.mark_thread_read(account_id, &t1.id, true)?;
        let _ = self.toggle_thread_label(account_id, &t1.id, &eng_id)?;
        let _ = self.toggle_thread_label(account_id, &t1.id, &product_id)?;

        // 2. Design unread Inbox thread
        let t2 = self.create_thread_with_message(
            account_id,
            "inbox",
            "Updated typography tokens & sidebar elevation specs",
            true,
            false,
            NewMessageRecord {
                sender: Participant {
                    name: "Clara Lindqvist".into(),
                    email: "clara@studio-north.io".into(),
                },
                to: vec![Participant {
                    name: "Omer Asaf".into(),
                    email: "omer@openmail.dev".into(),
                }],
                cc: vec![],
                sent_at: (now - Duration::hours(3)).to_rfc3339(),
                body: "Hey Omer,\n\nAttached the revised Figma export with the slightly cooler sidebar surface and tabular numeral alignment across timestamps and unread badges.".into(),
                attachments: vec![
                    AttachmentInput {
                        name: "open-mail-tokens-v3.fig".into(),
                        size_bytes: 4_250_000,
                        mime_type: "application/octet-stream".into(),
                    },
                    AttachmentInput {
                        name: "pane-proportions.png".into(),
                        size_bytes: 642_000,
                        mime_type: "image/png".into(),
                    },
                ],
                message_id_header: Some("<demo-201@studio-north.io>".into()),
                imap_uid: None,
            },
            Some("demo-thr-2"),
        )?;
        let _ = self.toggle_thread_label(account_id, &t2.id, &design_id)?;

        // 3. Finance Invoice
        let t3 = self.create_thread_with_message(
            account_id,
            "inbox",
            "Invoice #INV-2027-019 — Fastmail Business Hosting",
            false,
            false,
            NewMessageRecord {
                sender: Participant {
                    name: "Fastmail Billing".into(),
                    email: "billing@fastmail.com".into(),
                },
                to: vec![Participant {
                    name: "Omer Asaf".into(),
                    email: "omer@openmail.dev".into(),
                }],
                cc: vec![],
                sent_at: (now - Duration::days(1)).to_rfc3339(),
                body: "Hello Omer,\n\nYour monthly workspace statement for January 2027 ($48.00) has been processed. Your itemized PDF receipt is attached.".into(),
                attachments: vec![AttachmentInput {
                    name: "INV-2027-019.pdf".into(),
                    size_bytes: 214_500,
                    mime_type: "application/pdf".into(),
                }],
                message_id_header: Some("<demo-301@fastmail.com>".into()),
                imap_uid: None,
            },
            Some("demo-thr-3"),
        )?;
        let _ = self.toggle_thread_label(account_id, &t3.id, &finance_id)?;

        // 4. Starred Tauri thread
        let t4 = self.create_thread_with_message(
            account_id,
            "inbox",
            "Re: Tauri v2 window vibrancy & OS Keyring integration",
            false,
            true,
            NewMessageRecord {
                sender: Participant {
                    name: "Devon Brooks".into(),
                    email: "devon@tauri-community.org".into(),
                },
                to: vec![Participant {
                    name: "Omer Asaf".into(),
                    email: "omer@openmail.dev".into(),
                }],
                cc: vec![],
                sent_at: (now - Duration::days(1) - Duration::hours(2)).to_rfc3339(),
                body: "Good news — keeping IMAP/SMTP credentials in the OS keyring via Rust and exposing sanitized DTOs over Tauri commands keeps secrets completely isolated from the webview.".into(),
                attachments: vec![],
                message_id_header: Some("<demo-401@tauri-community.org>".into()),
                imap_uid: None,
            },
            Some("demo-thr-4"),
        )?;
        let _ = self.toggle_thread_label(account_id, &t4.id, &eng_id)?;

        // 5. Snoozed thread
        let t5 = self.create_thread_with_message(
            account_id,
            "snoozed",
            "Annual security audit questionnaire — SOC 2 vendor packet",
            false,
            false,
            NewMessageRecord {
                sender: Participant {
                    name: "Hannah Sterling".into(),
                    email: "compliance@acmecorp.com".into(),
                },
                to: vec![Participant {
                    name: "Omer Asaf".into(),
                    email: "omer@openmail.dev".into(),
                }],
                cc: vec![],
                sent_at: (now - Duration::days(2)).to_rfc3339(),
                body: "Hi Omer,\n\nReminder: please return sections 4 and 7 by next Monday so we can finalize the annual compliance renewal.".into(),
                attachments: vec![],
                message_id_header: Some("<demo-501@acmecorp.com>".into()),
                imap_uid: None,
            },
            Some("demo-thr-5"),
        )?;
        let future_due = (now + Duration::days(3)).to_rfc3339();
        self.snooze_thread(account_id, &t5.id, "Next Monday, 9:00 AM", Some(&future_due))?;
        let _ = self.toggle_thread_label(account_id, &t5.id, &finance_id)?;

        // 6. Sent thread
        let _ = self.create_thread_with_message(
            account_id,
            "sent",
            "Architecture proposal: Feature-sliced UI + Rust IMAP bridge",
            false,
            false,
            NewMessageRecord {
                sender: Participant {
                    name: "Omer Asaf".into(),
                    email: "omer@openmail.dev".into(),
                },
                to: vec![Participant {
                    name: "Elena Vance".into(),
                    email: "elena@openmail.dev".into(),
                }],
                cc: vec![],
                sent_at: (now - Duration::days(2)).to_rfc3339(),
                body: "Team,\n\nAll workspace persistence, IMAP/SMTP transport, and keyring credential handling now live cleanly in the Rust backend behind Tauri commands.".into(),
                attachments: vec![],
                message_id_header: Some("<demo-601@openmail.dev>".into()),
                imap_uid: None,
            },
            Some("demo-thr-6"),
        )?;

        // 7. Draft thread
        let _ = self.create_thread_with_message(
            account_id,
            "drafts",
            "Release notes draft — Open Mail v0.4",
            false,
            false,
            NewMessageRecord {
                sender: Participant {
                    name: "Omer Asaf".into(),
                    email: "omer@openmail.dev".into(),
                },
                to: vec![Participant {
                    name: "Open Mail Beta".into(),
                    email: "beta@openmail.dev".into(),
                }],
                cc: vec![],
                sent_at: (now - Duration::days(1)).to_rfc3339(),
                body: "Highlights include native Rust SQLite storage, TLS IMAP/SMTP integration, OS Keyring auth, and keyboard-first triage.".into(),
                attachments: vec![],
                message_id_header: None,
                imap_uid: None,
            },
            Some("demo-thr-7"),
        )?;

        // 8. Archive thread
        let _ = self.create_thread_with_message(
            account_id,
            "archive",
            "Domain renewal confirmation: openmail.dev",
            false,
            false,
            NewMessageRecord {
                sender: Participant {
                    name: "Cloudflare Registrar".into(),
                    email: "noreply@cloudflare.com".into(),
                },
                to: vec![Participant {
                    name: "Omer Asaf".into(),
                    email: "omer@openmail.dev".into(),
                }],
                cc: vec![],
                sent_at: (now - Duration::days(5)).to_rfc3339(),
                body: "Your domain openmail.dev has been renewed for 2 additional years through January 2029.".into(),
                attachments: vec![],
                message_id_header: Some("<demo-801@cloudflare.com>".into()),
                imap_uid: None,
            },
            Some("demo-thr-8"),
        )?;

        // 9. Trash thread
        let _ = self.create_thread_with_message(
            account_id,
            "trash",
            "Webinar invite: Legacy SOAP integrations in 2027",
            false,
            false,
            NewMessageRecord {
                sender: Participant {
                    name: "Enterprise Digest".into(),
                    email: "events@legacy-news.example".into(),
                },
                to: vec![Participant {
                    name: "Omer Asaf".into(),
                    email: "omer@openmail.dev".into(),
                }],
                cc: vec![],
                sent_at: (now - Duration::days(6)).to_rfc3339(),
                body: "Join our 60-minute live panel on migrating enterprise XML endpoints.".into(),
                attachments: vec![],
                message_id_header: Some("<demo-901@legacy-news.example>".into()),
                imap_uid: None,
            },
            Some("demo-thr-9"),
        )?;

        Ok(())
    }
}

fn map_account_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Account> {
    let kind_str: String = row.get(4)?;
    let kind = if kind_str == "live" {
        AccountKind::Live
    } else {
        AccountKind::Demo
    };
    let imap_port: Option<i64> = row.get(6)?;
    let smtp_port: Option<i64> = row.get(8)?;

    Ok(Account {
        id: row.get(0)?,
        name: row.get(1)?,
        email: row.get(2)?,
        provider: row.get(3)?,
        kind,
        imap_host: row.get(5)?,
        imap_port: imap_port.and_then(|v| u16::try_from(v).ok()),
        smtp_host: row.get(7)?,
        smtp_port: smtp_port.and_then(|v| u16::try_from(v).ok()),
        avatar_color: row.get(9)?,
        storage_used_gb: row.get(10)?,
        storage_limit_gb: row.get(11)?,
    })
}

fn insert_message_tx(
    tx: &rusqlite::Transaction<'_>,
    thread_id: &str,
    message: &NewMessageRecord,
) -> Result<(), AppError> {
    let message_id = format!("msg-{}", Uuid::new_v4());
    let to_json = serde_json::to_string(&message.to).unwrap_or_else(|_| "[]".into());
    let cc_json = if message.cc.is_empty() {
        None
    } else {
        Some(serde_json::to_string(&message.cc).unwrap_or_else(|_| "[]".into()))
    };

    tx.execute(
        "INSERT INTO messages (
            id, thread_id, sender_name, sender_email, to_json, cc_json,
            sent_at, body, message_id_header, imap_uid
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        params![
            message_id,
            thread_id,
            message.sender.name,
            message.sender.email,
            to_json,
            cc_json,
            message.sent_at,
            message.body,
            message.message_id_header,
            message.imap_uid.map(i64::from)
        ],
    )
    .map_err(|err| AppError::Storage(err.to_string()))?;

    for attachment in &message.attachments {
        let safe_name = sanitize_filename(&attachment.name)?;
        let safe_size = validate_attachment_size(attachment.size_bytes)?;
        let att_id = format!("att-{}", Uuid::new_v4());
        tx.execute(
            "INSERT INTO attachments (id, message_id, name, size_bytes, mime_type)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![
                att_id,
                message_id,
                safe_name,
                i64::try_from(safe_size).unwrap_or(0),
                attachment.mime_type
            ],
        )
        .map_err(|err| AppError::Storage(err.to_string()))?;
    }

    Ok(())
}

fn build_snippet(body: &str) -> String {
    body.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .chars()
        .take(140)
        .collect()
}

pub fn compute_folder_counts(threads: &[MailThread]) -> FolderCounts {
    let mut counts = FolderCounts::default();
    for thread in threads {
        if thread.folder == "inbox" && thread.is_unread {
            counts.inbox += 1;
        }
        if thread.is_starred && thread.folder != "trash" {
            counts.starred += 1;
        }
        if thread.folder == "snoozed" {
            counts.snoozed += 1;
        }
        if thread.folder == "drafts" {
            counts.drafts += 1;
        }
    }
    counts
}

pub fn compute_label_counts(labels: &[MailLabel], threads: &[MailThread]) -> HashMap<String, usize> {
    let mut counts: HashMap<String, usize> =
        labels.iter().map(|lbl| (lbl.id.clone(), 0usize)).collect();
    for thread in threads {
        if thread.folder == "trash" {
            continue;
        }
        for label_id in &thread.label_ids {
            if let Some(entry) = counts.get_mut(label_id) {
                *entry += 1;
            }
        }
    }
    counts
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn enforces_account_isolation_idor_protection() {
        let mut storage = MailStorage::open_in_memory().unwrap();
        let demo = storage.ensure_demo_account().unwrap();
        let other = storage
            .upsert_live_account(
                "Other",
                "other@example.com",
                "Custom",
                "imap.example.com",
                993,
                "smtp.example.com",
                465,
            )
            .unwrap();

        let demo_threads = storage
            .list_threads(&demo.id, Some("inbox"), None, false, None)
            .unwrap();
        let target_thread = &demo_threads[0];

        // Another account must not be able to read, mark, move, or delete demo's thread
        assert!(storage.get_thread(&other.id, &target_thread.id).is_err());
        assert!(
            storage
                .mark_thread_read(&other.id, &target_thread.id, false)
                .is_err()
        );
        assert!(
            storage
                .move_thread_folder(&other.id, &target_thread.id, "trash")
                .is_err()
        );
        assert!(
            storage
                .delete_thread_permanently(&other.id, &target_thread.id)
                .is_err()
        );
    }

    #[test]
    fn search_escapes_like_wildcards_safely() {
        let mut storage = MailStorage::open_in_memory().unwrap();
        let demo = storage.ensure_demo_account().unwrap();
        let all = storage
            .list_threads(&demo.id, None, None, false, Some("%"))
            .unwrap();
        assert!(all.is_empty());

        let matched = storage
            .list_threads(&demo.id, Some("inbox"), None, false, Some("Clara"))
            .unwrap();
        assert_eq!(matched.len(), 1);
    }

    #[test]
    fn due_snoozed_threads_return_to_inbox_unread() {
        let mut storage = MailStorage::open_in_memory().unwrap();
        let demo = storage.ensure_demo_account().unwrap();
        let inbox = storage
            .list_threads(&demo.id, Some("inbox"), None, false, None)
            .unwrap();
        let thread_id = inbox[0].id.clone();

        let past_due = (Utc::now() - Duration::minutes(5)).to_rfc3339();
        storage
            .snooze_thread(&demo.id, &thread_id, "Earlier", Some(&past_due))
            .unwrap();

        let snapshot = storage.get_workspace_snapshot(&demo.id).unwrap();
        let restored = snapshot
            .threads
            .iter()
            .find(|t| t.id == thread_id)
            .expect("restored thread");
        assert_eq!(restored.folder, "inbox");
        assert!(restored.is_unread);
        assert!(restored.snoozed_until_label.is_none());
    }

    #[test]
    fn delete_account_cascades_all_threads_and_labels() {
        let mut storage = MailStorage::open_in_memory().unwrap();
        let demo = storage.ensure_demo_account().unwrap();
        storage.delete_account(&demo.id).unwrap();
        assert!(storage.list_accounts().unwrap().is_empty());
        assert!(
            storage
                .list_threads(&demo.id, None, None, false, None)
                .unwrap()
                .is_empty()
        );
    }
}
