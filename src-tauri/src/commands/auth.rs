use tauri::State;

use crate::error::AppError;
use crate::mail::imap_client::{fetch_recent_messages, verify_imap_login};
use crate::mail::presets::{find_preset, get_provider_presets};
use crate::models::mail::{Account, ProviderPreset, SignInRequest, SignInResult, WorkspaceSnapshot};
use crate::security::validation::{
    reject_header_injection, validate_email, validate_server_endpoint,
};
use crate::state::AppState;

#[tauri::command]
pub fn get_provider_presets_cmd() -> Vec<ProviderPreset> {
    get_provider_presets()
}

#[tauri::command]
pub fn list_accounts(state: State<'_, AppState>) -> Result<Vec<Account>, AppError> {
    let storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    storage.list_accounts()
}

#[tauri::command]
pub async fn sign_in_account(
    state: State<'_, AppState>,
    request: SignInRequest,
) -> Result<SignInResult, AppError> {
    let email = validate_email(&request.email)?;
    if request.password.trim().is_empty() {
        return Err(AppError::Validation("Password or app password is required.".into()));
    }

    let preset = find_preset(&request.provider_id);
    let allow_localhost = preset.as_ref().is_some_and(|p| p.allows_localhost);
    let provider_name = preset
        .as_ref()
        .map(|p| p.name.clone())
        .unwrap_or_else(|| "Custom IMAP/SMTP".into());

    let (imap_host, imap_port) =
        validate_server_endpoint(&request.imap_host, request.imap_port, allow_localhost)?;
    let (smtp_host, smtp_port) =
        validate_server_endpoint(&request.smtp_host, request.smtp_port, allow_localhost)?;

    let display_name = match request.display_name.as_deref() {
        Some(raw) if !raw.trim().is_empty() => reject_header_injection(raw, "Display name")?,
        _ => email
            .split('@')
            .next()
            .unwrap_or("User")
            .to_string(),
    };

    // Verify credentials against live TLS IMAP server before saving anything
    verify_imap_login(
        imap_host.clone(),
        imap_port,
        email.clone(),
        request.password.clone(),
    )
    .await?;

    let account = {
        let mut storage = state
            .storage
            .lock()
            .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
        storage.upsert_live_account(
            &display_name,
            &email,
            &provider_name,
            &imap_host,
            imap_port,
            &smtp_host,
            smtp_port,
        )?
    };

    let persisted_in_keyring = state
        .secrets
        .store_password(&account.id, &request.password)?;

    let mut sync_note = None;
    match fetch_recent_messages(imap_host, imap_port, email, request.password, 25).await {
        Ok(fetched) if !fetched.is_empty() => {
            let mut storage = state
                .storage
                .lock()
                .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
            let count = storage.upsert_synced_threads(&account.id, &fetched)?;
            if count > 0 {
                sync_note = Some(format!("Synced {count} recent conversations."));
            }
        }
        Ok(_) => {}
        Err(err) => {
            sync_note = Some(format!("Signed in; initial sync skipped ({err})."));
        }
    }

    let snapshot = {
        let mut storage = state
            .storage
            .lock()
            .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
        storage.get_workspace_snapshot(&account.id)?
    };

    Ok(SignInResult {
        snapshot,
        persisted_in_keyring,
        sync_note,
    })
}

#[tauri::command]
pub fn sign_in_demo(state: State<'_, AppState>) -> Result<WorkspaceSnapshot, AppError> {
    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    let account = storage.ensure_demo_account()?;
    storage.get_workspace_snapshot(&account.id)
}

#[tauri::command]
pub fn sign_out_account(state: State<'_, AppState>, account_id: String) -> Result<(), AppError> {
    state.secrets.delete_password(&account_id)?;
    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    storage.delete_account(&account_id)
}
