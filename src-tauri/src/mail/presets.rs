use crate::models::mail::ProviderPreset;

pub fn get_provider_presets() -> Vec<ProviderPreset> {
    vec![
        ProviderPreset {
            id: "fastmail".into(),
            name: "Fastmail".into(),
            imap_host: "imap.fastmail.com".into(),
            imap_port: 993,
            smtp_host: "smtp.fastmail.com".into(),
            smtp_port: 465,
            allows_localhost: false,
            helper_note: "Use an app password generated from Settings → Privacy & Security.".into(),
        },
        ProviderPreset {
            id: "gmail".into(),
            name: "Gmail".into(),
            imap_host: "imap.gmail.com".into(),
            imap_port: 993,
            smtp_host: "smtp.gmail.com".into(),
            smtp_port: 465,
            allows_localhost: false,
            helper_note: "Enable IMAP and sign in with a 16-character Google App Password.".into(),
        },
        ProviderPreset {
            id: "outlook".into(),
            name: "Outlook / 365".into(),
            imap_host: "outlook.office365.com".into(),
            imap_port: 993,
            smtp_host: "smtp.office365.com".into(),
            smtp_port: 587,
            allows_localhost: false,
            helper_note: "Uses IMAP over TLS (993) and SMTP STARTTLS (587).".into(),
        },
        ProviderPreset {
            id: "icloud".into(),
            name: "iCloud Mail".into(),
            imap_host: "imap.mail.me.com".into(),
            imap_port: 993,
            smtp_host: "smtp.mail.me.com".into(),
            smtp_port: 587,
            allows_localhost: false,
            helper_note: "Generate an app-specific password at appleid.apple.com.".into(),
        },
        ProviderPreset {
            id: "proton-bridge".into(),
            name: "Proton Bridge".into(),
            imap_host: "127.0.0.1".into(),
            imap_port: 1143,
            smtp_host: "127.0.0.1".into(),
            smtp_port: 1025,
            allows_localhost: true,
            helper_note: "Requires Proton Mail Bridge running locally with its bridge password.".into(),
        },
        ProviderPreset {
            id: "custom".into(),
            name: "Custom IMAP/SMTP".into(),
            imap_host: String::new(),
            imap_port: 993,
            smtp_host: String::new(),
            smtp_port: 465,
            allows_localhost: false,
            helper_note: "Enter your provider's TLS IMAP and SMTP server details.".into(),
        },
    ]
}

pub fn find_preset(provider_id: &str) -> Option<ProviderPreset> {
    get_provider_presets()
        .into_iter()
        .find(|preset| preset.id == provider_id)
}
