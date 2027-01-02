use std::net::{TcpStream, ToSocketAddrs};
use std::time::Duration;

use chrono::{DateTime, Utc};
use mail_parser::{Address, MessageParser, MimeHeaders};
use native_tls::{TlsConnector, TlsStream};

use crate::error::AppError;
use crate::models::mail::{AttachmentInput, Participant};
use crate::security::validation::{MAX_BODY_CHARS, sanitize_filename, validate_attachment_size};
use crate::storage::repository::{NewMessageRecord, SyncedThreadInput};

const CONNECT_TIMEOUT: Duration = Duration::from_secs(15);

fn build_strict_tls_connector() -> Result<TlsConnector, AppError> {
    TlsConnector::builder()
        .build()
        .map_err(|err| AppError::Transport(format!("Failed to initialize TLS: {err}")))
}

fn connect_imap_session(
    host: &str,
    port: u16,
    email: &str,
    password: &str,
) -> Result<imap::Session<TlsStream<TcpStream>>, AppError> {
    let tls = build_strict_tls_connector()?;
    let client = if port == 1143 {
        imap::connect_starttls((host, port), host, &tls).map_err(|err| {
            AppError::Transport(format!("Could not connect (STARTTLS) to {host}:{port}: {err}"))
        })?
    } else {
        let addr = (host, port)
            .to_socket_addrs()
            .map_err(|err| AppError::Transport(format!("Could not resolve {host}: {err}")))?
            .next()
            .ok_or_else(|| AppError::Transport(format!("No address resolved for {host}")))?;

        let tcp = TcpStream::connect_timeout(&addr, CONNECT_TIMEOUT).map_err(|err| {
            AppError::Transport(format!("Could not connect to {host}:{port}: {err}"))
        })?;
        let _ = tcp.set_read_timeout(Some(CONNECT_TIMEOUT));
        let _ = tcp.set_write_timeout(Some(CONNECT_TIMEOUT));

        let tls_stream = tls
            .connect(host, tcp)
            .map_err(|err| AppError::Transport(format!("TLS handshake failed for {host}: {err}")))?;

        let mut client = imap::Client::new(tls_stream);
        client
            .read_greeting()
            .map_err(|err| AppError::Transport(format!("IMAP greeting failed: {err}")))?;
        client
    };

    let session = client
        .login(email, password)
        .map_err(|(err, _)| AppError::Auth(format!("IMAP authentication failed: {err}")))?;

    Ok(session)
}

/// Verifies IMAP TLS connectivity and credentials without storing anything.
pub async fn verify_imap_login(
    host: String,
    port: u16,
    email: String,
    password: String,
) -> Result<(), AppError> {
    tokio::task::spawn_blocking(move || {
        let mut session = connect_imap_session(&host, port, &email, &password)?;
        let _ = session.noop();
        let _ = session.logout();
        Ok(())
    })
    .await
    .map_err(|_| AppError::Internal("IMAP verification task failed.".into()))?
}

/// Fetches recent messages from key IMAP folders using strict TLS and safe MIME parsing.
pub async fn fetch_recent_messages(
    host: String,
    port: u16,
    email: String,
    password: String,
    max_per_folder: usize,
) -> Result<Vec<SyncedThreadInput>, AppError> {
    tokio::task::spawn_blocking(move || {
        let mut session = connect_imap_session(&host, port, &email, &password)?;
        let mut collected = Vec::new();
        let parser = MessageParser::default();

        let folder_candidates = [
            ("INBOX", "inbox"),
            ("Sent", "sent"),
            ("Archive", "archive"),
        ];

        for (imap_folder, app_folder) in folder_candidates {
            if session.examine(imap_folder).is_err() {
                continue;
            }
            let Ok(uids) = session.uid_search("ALL") else {
                continue;
            };
            if uids.is_empty() {
                continue;
            }

            let mut sorted_uids: Vec<u32> = uids.into_iter().collect();
            sorted_uids.sort_unstable();
            let start = sorted_uids.len().saturating_sub(max_per_folder);
            let target_uids = &sorted_uids[start..];
            let uid_set = target_uids
                .iter()
                .map(u32::to_string)
                .collect::<Vec<_>>()
                .join(",");

            let Ok(fetches) = session.uid_fetch(&uid_set, "(UID FLAGS RFC822)") else {
                continue;
            };

            for fetch in fetches.iter() {
                let Some(raw) = fetch.body() else {
                    continue;
                };
                let Some(parsed) = parser.parse(raw) else {
                    continue;
                };

                let uid = fetch.uid.unwrap_or(0);
                let flags = fetch.flags();
                let is_unread = !flags.iter().any(|f| matches!(f, imap::types::Flag::Seen));
                let is_starred = flags.iter().any(|f| matches!(f, imap::types::Flag::Flagged));

                let subject = parsed
                    .subject()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .unwrap_or("(No subject)")
                    .chars()
                    .take(512)
                    .collect::<String>();

                let sender = extract_first_participant(parsed.from())
                    .unwrap_or_else(|| Participant {
                        name: "Unknown Sender".into(),
                        email: "unknown@sender.invalid".into(),
                    });
                let to = extract_participants(parsed.to());
                let cc = extract_participants(parsed.cc());

                let sent_at = parsed
                    .date()
                    .and_then(|dt| DateTime::from_timestamp(dt.to_timestamp(), 0))
                    .map(|dt| dt.to_rfc3339())
                    .unwrap_or_else(|| Utc::now().to_rfc3339());

                let body = extract_safe_plain_body(&parsed);
                let attachments = extract_attachments(&parsed);
                let message_id_header = parsed
                    .message_id()
                    .map(|id| format!("<{}>", id.trim_matches(['<', '>'])));

                let external_key = message_id_header
                    .clone()
                    .unwrap_or_else(|| format!("{imap_folder}:{uid}"));

                collected.push(SyncedThreadInput {
                    external_key,
                    folder: app_folder.to_string(),
                    subject,
                    is_unread,
                    is_starred,
                    message: NewMessageRecord {
                        sender,
                        to,
                        cc,
                        sent_at,
                        body,
                        attachments,
                        message_id_header,
                        imap_uid: fetch.uid,
                    },
                });
            }
        }

        let _ = session.logout();
        Ok(collected)
    })
    .await
    .map_err(|_| AppError::Internal("IMAP sync task failed.".into()))?
}

fn extract_first_participant(addr: Option<&Address<'_>>) -> Option<Participant> {
    extract_participants(addr).into_iter().next()
}

fn extract_participants(addr: Option<&Address<'_>>) -> Vec<Participant> {
    let Some(address) = addr else {
        return Vec::new();
    };
    address
        .iter()
        .filter_map(|item| {
            let email = item.address()?.trim().to_string();
            let name = item
                .name()
                .map(str::trim)
                .filter(|n| !n.is_empty())
                .unwrap_or(&email)
                .to_string();
            Some(Participant { name, email })
        })
        .collect()
}

fn extract_safe_plain_body(message: &mail_parser::Message<'_>) -> String {
    let raw = if let Some(text) = message.body_text(0) {
        text.to_string()
    } else if let Some(html) = message.body_html(0) {
        strip_html_to_text(&html)
    } else {
        String::new()
    };

    raw.chars().take(MAX_BODY_CHARS).collect()
}

fn extract_attachments(message: &mail_parser::Message<'_>) -> Vec<AttachmentInput> {
    message
        .attachments()
        .filter_map(|part| {
            let raw_name = part.attachment_name().unwrap_or("attachment");
            let safe_name = sanitize_filename(raw_name).ok()?;
            let size_bytes = u64::try_from(part.contents().len()).unwrap_or(0);
            let safe_size = validate_attachment_size(size_bytes).ok()?;
            let mime_type = part
                .content_type()
                .map(|ct| match &ct.c_subtype {
                    Some(sub) => format!("{}/{}", ct.c_type, sub),
                    None => ct.c_type.to_string(),
                })
                .unwrap_or_else(|| "application/octet-stream".into());

            Some(AttachmentInput {
                name: safe_name,
                size_bytes: safe_size,
                mime_type,
            })
        })
        .collect()
}

/// Converts HTML email content to plain text so untrusted remote HTML never executes in the webview.
fn strip_html_to_text(html: &str) -> String {
    let mut output = String::with_capacity(html.len().min(32_768));
    let mut in_tag = false;
    let mut skip_block = false;
    let lower = html.to_lowercase();
    let bytes = lower.as_bytes();

    let mut i = 0;
    let chars: Vec<(usize, char)> = html.char_indices().collect();
    while i < chars.len() {
        let (byte_idx, ch) = chars[i];
        if ch == '<' {
            in_tag = true;
            if bytes[byte_idx..].starts_with(b"<script") || bytes[byte_idx..].starts_with(b"<style")
            {
                skip_block = true;
            } else if bytes[byte_idx..].starts_with(b"</script")
                || bytes[byte_idx..].starts_with(b"</style")
            {
                skip_block = false;
            } else if bytes[byte_idx..].starts_with(b"<br")
                || bytes[byte_idx..].starts_with(b"</p")
                || bytes[byte_idx..].starts_with(b"</div")
            {
                output.push('\n');
            }
        } else if ch == '>' {
            in_tag = false;
        } else if !in_tag && !skip_block {
            output.push(ch);
        }
        i += 1;
    }

    output
        .replace("&nbsp;", " ")
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .trim()
        .to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strips_script_tags_and_html_safely() {
        let raw = "<div>Hello<script>alert('xss')</script><p>World &amp; Team</p></div>";
        let plain = strip_html_to_text(raw);
        assert!(!plain.contains("<script"));
        assert!(!plain.contains("alert('xss')"));
        assert!(plain.contains("Hello"));
        assert!(plain.contains("World & Team"));
    }
}
