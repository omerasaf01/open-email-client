use chrono::Utc;
use tauri::State;

use crate::error::AppError;
use crate::mail::imap_client::fetch_recent_messages;
use crate::mail::smtp_client::{OutgoingEmail, send_smtp_email};
use crate::models::mail::{
    AccountKind, MailThread, Participant, ReplyRequest, SaveDraftRequest, SendMessageRequest,
    SyncResult,
};
use crate::security::validation::{
    MAX_BODY_CHARS, MAX_SUBJECT_LEN, reject_header_injection, validate_recipient_list,
};
use crate::state::AppState;
use crate::storage::repository::NewMessageRecord;

#[tauri::command]
pub async fn sync_account(
    state: State<'_, AppState>,
    account_id: String,
) -> Result<SyncResult, AppError> {
    let account = {
        let storage = state
            .storage
            .lock()
            .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
        storage.get_account(&account_id)?
    };

    let now = Utc::now().to_rfc3339();

    if account.kind == AccountKind::Demo {
        return Ok(SyncResult {
            synced_count: 0,
            synced_at: now,
            message: "Demo workspace is up to date.".into(),
        });
    }

    let imap_host = account
        .imap_host
        .ok_or_else(|| AppError::Validation("Account has no IMAP server configured.".into()))?;
    let imap_port = account.imap_port.unwrap_or(993);
    let password = state.secrets.get_password(&account.id)?;

    let fetched = fetch_recent_messages(
        imap_host,
        imap_port,
        account.email.clone(),
        password.to_string(),
        30,
    )
    .await?;

    let synced_count = {
        let mut storage = state
            .storage
            .lock()
            .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
        storage.upsert_synced_threads(&account.id, &fetched)?
    };

    Ok(SyncResult {
        synced_count,
        synced_at: Utc::now().to_rfc3339(),
        message: if synced_count == 0 {
            "Mailbox is up to date.".into()
        } else {
            format!("Synced {synced_count} new conversations.")
        },
    })
}

#[tauri::command]
pub async fn send_message(
    state: State<'_, AppState>,
    request: SendMessageRequest,
) -> Result<MailThread, AppError> {
    let to_emails = validate_recipient_list(&request.to, true)?;
    let cc_emails = match request.cc.as_deref() {
        Some(raw) if !raw.trim().is_empty() => validate_recipient_list(raw, false)?,
        _ => Vec::new(),
    };

    let subject = reject_header_injection(&request.subject, "Subject")?;
    if subject.is_empty() || subject.chars().count() > MAX_SUBJECT_LEN {
        return Err(AppError::Validation(
            "Subject must be between 1 and 512 characters.".into(),
        ));
    }
    if request.body.chars().count() > MAX_BODY_CHARS {
        return Err(AppError::Validation(
            "Message body exceeds the maximum allowed length.".into(),
        ));
    }

    let account = {
        let storage = state
            .storage
            .lock()
            .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
        storage.get_account(&request.account_id)?
    };

    if account.kind == AccountKind::Live {
        let smtp_host = account
            .smtp_host
            .as_deref()
            .ok_or_else(|| AppError::Validation("Account has no SMTP host configured.".into()))?;
        let smtp_port = account.smtp_port.unwrap_or(465);
        let password = state.secrets.get_password(&account.id)?;

        send_smtp_email(
            smtp_host,
            smtp_port,
            &account.email,
            &password,
            OutgoingEmail {
                from_name: account.name.clone(),
                from_email: account.email.clone(),
                to: to_emails.clone(),
                cc: cc_emails.clone(),
                subject: subject.clone(),
                body: request.body.clone(),
                in_reply_to: None,
            },
        )
        .await?;
    }

    let now = Utc::now().to_rfc3339();
    let to_participants = to_emails
        .iter()
        .map(|email| Participant {
            name: email.split('@').next().unwrap_or(email).to_string(),
            email: email.clone(),
        })
        .collect();
    let cc_participants = cc_emails
        .iter()
        .map(|email| Participant {
            name: email.split('@').next().unwrap_or(email).to_string(),
            email: email.clone(),
        })
        .collect();

    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;

    storage.create_thread_with_message(
        &account.id,
        "sent",
        &subject,
        false,
        false,
        NewMessageRecord {
            sender: Participant {
                name: account.name,
                email: account.email,
            },
            to: to_participants,
            cc: cc_participants,
            sent_at: now,
            body: request.body,
            attachments: request.attachments,
            message_id_header: None,
            imap_uid: None,
        },
        None,
    )
}

#[tauri::command]
pub async fn reply_to_thread(
    state: State<'_, AppState>,
    request: ReplyRequest,
) -> Result<MailThread, AppError> {
    let trimmed_body = request.body.trim().to_string();
    if trimmed_body.is_empty() {
        return Err(AppError::Validation("Reply body cannot be empty.".into()));
    }
    if trimmed_body.chars().count() > MAX_BODY_CHARS {
        return Err(AppError::Validation(
            "Reply exceeds maximum allowed length.".into(),
        ));
    }
    if !matches!(request.mode.as_str(), "reply" | "replyAll" | "forward") {
        return Err(AppError::Validation("Unsupported reply mode.".into()));
    }

    let (account, thread) = {
        let storage = state
            .storage
            .lock()
            .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
        let acc = storage.get_account(&request.account_id)?;
        let thr = storage.get_thread(&request.account_id, &request.thread_id)?;
        (acc, thr)
    };

    let target_msg = thread
        .messages
        .iter()
        .rev()
        .find(|msg| msg.sender.email != account.email)
        .or_else(|| thread.messages.last())
        .ok_or_else(|| AppError::NotFound("Thread has no messages to reply to.".into()))?;

    let to_participants = if request.mode == "forward" {
        vec![Participant {
            name: "Forwarded".into(),
            email: account.email.clone(),
        }]
    } else {
        vec![target_msg.sender.clone()]
    };

    let cc_participants: Vec<Participant> = if request.mode == "replyAll" {
        target_msg
            .to
            .iter()
            .chain(target_msg.cc.iter().flatten())
            .filter(|person| person.email != account.email && person.email != target_msg.sender.email)
            .cloned()
            .collect()
    } else {
        Vec::new()
    };

    if account.kind == AccountKind::Live && request.mode != "forward" {
        let smtp_host = account
            .smtp_host
            .as_deref()
            .ok_or_else(|| AppError::Validation("Account has no SMTP host configured.".into()))?;
        let smtp_port = account.smtp_port.unwrap_or(465);
        let password = state.secrets.get_password(&account.id)?;

        let reply_subject = if thread.subject.to_lowercase().starts_with("re:") {
            thread.subject.clone()
        } else {
            format!("Re: {}", thread.subject)
        };

        send_smtp_email(
            smtp_host,
            smtp_port,
            &account.email,
            &password,
            OutgoingEmail {
                from_name: account.name.clone(),
                from_email: account.email.clone(),
                to: to_participants.iter().map(|p| p.email.clone()).collect(),
                cc: cc_participants.iter().map(|p| p.email.clone()).collect(),
                subject: reply_subject,
                body: trimmed_body.clone(),
                in_reply_to: target_msg.message_id_header.clone(),
            },
        )
        .await?;
    }

    let now = Utc::now().to_rfc3339();
    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;

    storage.append_message_to_thread(
        &account.id,
        &thread.id,
        NewMessageRecord {
            sender: Participant {
                name: account.name,
                email: account.email,
            },
            to: to_participants,
            cc: cc_participants,
            sent_at: now,
            body: trimmed_body,
            attachments: Vec::new(),
            message_id_header: None,
            imap_uid: None,
        },
    )
}

#[tauri::command]
pub fn save_draft(
    state: State<'_, AppState>,
    request: SaveDraftRequest,
) -> Result<MailThread, AppError> {
    let to_emails = validate_recipient_list(&request.to, false)?;
    let cc_emails = match request.cc.as_deref() {
        Some(raw) if !raw.trim().is_empty() => validate_recipient_list(raw, false)?,
        _ => Vec::new(),
    };
    let subject = reject_header_injection(&request.subject, "Subject")?;
    let final_subject = if subject.is_empty() {
        "(No subject)".to_string()
    } else {
        subject
    };

    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    let account = storage.get_account(&request.account_id)?;

    let to_participants = if to_emails.is_empty() {
        vec![Participant {
            name: "Draft Recipient".into(),
            email: "draft@openmail.dev".into(),
        }]
    } else {
        to_emails
            .iter()
            .map(|email| Participant {
                name: email.split('@').next().unwrap_or(email).to_string(),
                email: email.clone(),
            })
            .collect()
    };

    let cc_participants = cc_emails
        .iter()
        .map(|email| Participant {
            name: email.split('@').next().unwrap_or(email).to_string(),
            email: email.clone(),
        })
        .collect();

    storage.create_thread_with_message(
        &account.id,
        "drafts",
        &final_subject,
        false,
        false,
        NewMessageRecord {
            sender: Participant {
                name: account.name,
                email: account.email,
            },
            to: to_participants,
            cc: cc_participants,
            sent_at: Utc::now().to_rfc3339(),
            body: request.body,
            attachments: request.attachments,
            message_id_header: None,
            imap_uid: None,
        },
        None,
    )
}
