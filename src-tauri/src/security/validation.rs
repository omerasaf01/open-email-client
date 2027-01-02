use std::net::IpAddr;

use crate::error::AppError;

pub const MAX_ATTACHMENT_BYTES: u64 = 25 * 1024 * 1024;
pub const MAX_EMAIL_LEN: usize = 254;
pub const MAX_SUBJECT_LEN: usize = 512;
pub const MAX_BODY_CHARS: usize = 200_000;

const ALLOWED_LABEL_COLORS: &[&str] = &["indigo", "emerald", "amber", "rose", "sky", "violet"];
const ALLOWED_FOLDERS: &[&str] = &["inbox", "snoozed", "sent", "drafts", "archive", "trash"];

/// Rejects CR, LF, and NUL bytes to prevent SMTP/IMAP header injection.
pub fn reject_header_injection(value: &str, field: &str) -> Result<String, AppError> {
    if value.chars().any(|ch| ch == '\r' || ch == '\n' || ch == '\0') {
        return Err(AppError::Validation(format!(
            "{field} contains forbidden line-break or control characters."
        )));
    }
    Ok(value.trim().to_string())
}

/// Validates a single email address without allowing whitespace or control characters.
pub fn validate_email(raw: &str) -> Result<String, AppError> {
    let trimmed = reject_header_injection(raw, "Email address")?;
    if trimmed.is_empty() || trimmed.len() > MAX_EMAIL_LEN {
        return Err(AppError::Validation(
            "Email address must be between 1 and 254 characters.".into(),
        ));
    }
    if trimmed.chars().any(|ch| ch.is_whitespace() || ch.is_control()) {
        return Err(AppError::Validation(
            "Email address cannot contain whitespace or control characters.".into(),
        ));
    }

    let Some((local, domain)) = trimmed.split_once('@') else {
        return Err(AppError::Validation(
            "Email address must include '@' and a domain.".into(),
        ));
    };

    if local.is_empty() || local.len() > 64 || domain.is_empty() || !domain.contains('.') {
        return Err(AppError::Validation(
            "Please enter a valid email address.".into(),
        ));
    }
    if domain.starts_with('.') || domain.ends_with('.') || domain.contains("..") {
        return Err(AppError::Validation(
            "Email domain format is invalid.".into(),
        ));
    }

    Ok(trimmed.to_lowercase())
}

/// Parses and validates a comma-separated recipient list.
pub fn validate_recipient_list(raw: &str, required: bool) -> Result<Vec<String>, AppError> {
    let clean = reject_header_injection(raw, "Recipients")?;
    let items: Vec<String> = clean
        .split(',')
        .map(str::trim)
        .filter(|item| !item.is_empty())
        .map(validate_email)
        .collect::<Result<Vec<_>, _>>()?;

    if required && items.is_empty() {
        return Err(AppError::Validation(
            "At least one valid recipient email address is required.".into(),
        ));
    }
    if items.len() > 50 {
        return Err(AppError::Validation(
            "Cannot send to more than 50 recipients at once.".into(),
        ));
    }

    Ok(items)
}

/// Validates a mail server hostname and port while blocking metadata/SSRF targets.
pub fn validate_server_endpoint(
    raw_host: &str,
    port: u16,
    allow_localhost: bool,
) -> Result<(String, u16), AppError> {
    let host = reject_header_injection(raw_host, "Server host")?.to_lowercase();
    if host.is_empty() || host.len() > 253 {
        return Err(AppError::Validation("Server hostname is invalid.".into()));
    }
    if host.contains("://")
        || host.contains('/')
        || host.contains('?')
        || host.contains('#')
        || host.contains('@')
        || host.chars().any(|ch| ch.is_whitespace() || ch.is_control())
    {
        return Err(AppError::Validation(
            "Server hostname must be a plain domain name without schemes or paths.".into(),
        ));
    }
    if port == 0 {
        return Err(AppError::Validation(
            "Server port must be between 1 and 65535.".into(),
        ));
    }

    let is_localhost_name = host == "localhost" || host.ends_with(".localhost");
    if let Ok(ip) = host.parse::<IpAddr>() {
        let is_loopback = ip.is_loopback();
        let is_unsafe_ip = match ip {
            IpAddr::V4(v4) => {
                v4.is_unspecified() || v4.is_link_local() || v4.is_multicast() || v4.is_broadcast()
            }
            IpAddr::V6(v6) => v6.is_unspecified() || v6.is_multicast(),
        };

        if is_unsafe_ip {
            return Err(AppError::Validation(
                "Server IP address is not permitted.".into(),
            ));
        }
        if is_loopback && !allow_localhost {
            return Err(AppError::Validation(
                "Loopback server addresses are only allowed for local mail bridges.".into(),
            ));
        }
    } else {
        if is_localhost_name && !allow_localhost {
            return Err(AppError::Validation(
                "Localhost server addresses are only allowed for local mail bridges.".into(),
            ));
        }
        let valid_labels = host.split('.').all(|label| {
            !label.is_empty()
                && label.len() <= 63
                && !label.starts_with('-')
                && !label.ends_with('-')
                && label.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
        });
        if !valid_labels || (!is_localhost_name && !host.contains('.')) {
            return Err(AppError::Validation(
                "Server hostname format is invalid.".into(),
            ));
        }
    }

    Ok((host, port))
}

/// Validates and strips dangerous path traversal characters from an attachment filename.
pub fn sanitize_filename(raw: &str) -> Result<String, AppError> {
    let cleaned = raw
        .chars()
        .filter(|ch| !ch.is_control() && *ch != '\0')
        .collect::<String>()
        .replace(['/', '\\'], "_");

    let trimmed = cleaned.trim().trim_matches('.');
    if trimmed.is_empty() || trimmed.contains("..") {
        return Err(AppError::Validation("Attachment filename is invalid.".into()));
    }

    let clamped: String = trimmed.chars().take(180).collect();
    Ok(clamped)
}

/// Enforces attachment byte limits.
pub fn validate_attachment_size(size_bytes: u64) -> Result<u64, AppError> {
    if size_bytes > MAX_ATTACHMENT_BYTES {
        return Err(AppError::Validation(
            "Attachment exceeds the 25 MB limit.".into(),
        ));
    }
    Ok(size_bytes)
}

/// Validates a target storage folder name.
pub fn validate_folder(folder: &str) -> Result<String, AppError> {
    let normalized = folder.trim().to_lowercase();
    if ALLOWED_FOLDERS.contains(&normalized.as_str()) {
        Ok(normalized)
    } else {
        Err(AppError::Validation("Target folder is invalid.".into()))
    }
}

/// Validates a label display name.
pub fn validate_label_name(raw: &str) -> Result<String, AppError> {
    let clean = reject_header_injection(raw, "Label name")?;
    let len = clean.chars().count();
    if len == 0 || len > 32 {
        return Err(AppError::Validation(
            "Label name must be between 1 and 32 characters.".into(),
        ));
    }
    Ok(clean)
}

/// Validates a label palette key.
pub fn validate_label_color(raw: &str) -> Result<String, AppError> {
    let normalized = raw.trim().to_lowercase();
    if ALLOWED_LABEL_COLORS.contains(&normalized.as_str()) {
        Ok(normalized)
    } else {
        Err(AppError::Validation("Unsupported label color.".into()))
    }
}

/// Escapes SQL LIKE wildcards using backslash as the ESCAPE character.
pub fn escape_sql_like(query: &str) -> String {
    let mut escaped = String::with_capacity(query.len());
    for ch in query.chars() {
        match ch {
            '\\' | '%' | '_' => {
                escaped.push('\\');
                escaped.push(ch);
            }
            _ => escaped.push(ch),
        }
    }
    escaped
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_email_crlf_injection() {
        assert!(validate_email("user@example.com\r\nBcc: evil@attacker.tld").is_err());
        assert!(validate_email("user@example.com\n").is_err());
        assert!(validate_email("user example@domain.com").is_err());
        assert_eq!(
            validate_email("  Omer@OpenMail.Dev ").unwrap(),
            "omer@openmail.dev"
        );
    }

    #[test]
    fn validates_server_endpoints_and_blocks_ssrf() {
        assert!(validate_server_endpoint("imap.gmail.com", 993, false).is_ok());
        assert!(validate_server_endpoint("https://imap.gmail.com", 993, false).is_err());
        assert!(validate_server_endpoint("169.254.169.254", 993, true).is_err());
        assert!(validate_server_endpoint("127.0.0.1", 1143, false).is_err());
        assert!(validate_server_endpoint("127.0.0.1", 1143, true).is_ok());
        assert!(validate_server_endpoint("imap.gmail.com", 0, false).is_err());
    }

    #[test]
    fn sanitizes_traversal_filenames() {
        assert!(sanitize_filename("../../etc/passwd").is_err());
        assert!(sanitize_filename("..").is_err());
        assert_eq!(
            sanitize_filename("report_2027.pdf").unwrap(),
            "report_2027.pdf"
        );
        assert_eq!(
            sanitize_filename("folder/sub\\file.txt").unwrap(),
            "folder_sub_file.txt"
        );
    }

    #[test]
    fn escapes_sql_like_wildcards() {
        assert_eq!(escape_sql_like("100%_off\\test"), "100\\%\\_off\\\\test");
    }
}
