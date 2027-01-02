use std::time::Duration;

use lettre::message::Mailbox;
use lettre::transport::smtp::authentication::Credentials;
use lettre::{AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor};

use crate::error::AppError;

const SMTP_TIMEOUT: Duration = Duration::from_secs(15);

pub struct OutgoingEmail {
    pub from_name: String,
    pub from_email: String,
    pub to: Vec<String>,
    pub cc: Vec<String>,
    pub subject: String,
    pub body: String,
    pub in_reply_to: Option<String>,
}

pub async fn send_smtp_email(
    smtp_host: &str,
    smtp_port: u16,
    username: &str,
    password: &str,
    email: OutgoingEmail,
) -> Result<(), AppError> {
    let from_mailbox: Mailbox = format!("{} <{}>", email.from_name, email.from_email)
        .parse()
        .map_err(|_| AppError::Validation("Sender mailbox format is invalid.".into()))?;

    let mut builder = Message::builder()
        .from(from_mailbox)
        .subject(email.subject);

    for recipient in &email.to {
        let mailbox: Mailbox = recipient
            .parse()
            .map_err(|_| AppError::Validation(format!("Invalid recipient: {recipient}")))?;
        builder = builder.to(mailbox);
    }

    for recipient in &email.cc {
        let mailbox: Mailbox = recipient
            .parse()
            .map_err(|_| AppError::Validation(format!("Invalid Cc recipient: {recipient}")))?;
        builder = builder.cc(mailbox);
    }

    if let Some(reply_id) = &email.in_reply_to {
        builder = builder.in_reply_to(reply_id.clone());
        builder = builder.references(reply_id.clone());
    }

    let message = builder
        .body(email.body)
        .map_err(|err| AppError::Transport(format!("Failed to compose MIME message: {err}")))?;

    let creds = Credentials::new(username.to_string(), password.to_string());

    let transport_builder = if smtp_port == 465 {
        AsyncSmtpTransport::<Tokio1Executor>::relay(smtp_host)
    } else {
        AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(smtp_host)
    }
    .map_err(|err| AppError::Transport(format!("Invalid SMTP configuration: {err}")))?;

    let mailer = transport_builder
        .port(smtp_port)
        .credentials(creds)
        .timeout(Some(SMTP_TIMEOUT))
        .build();

    mailer
        .send(message)
        .await
        .map_err(|err| AppError::Transport(format!("SMTP delivery failed: {err}")))?;

    Ok(())
}
