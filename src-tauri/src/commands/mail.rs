use tauri::State;

use crate::error::AppError;
use crate::models::mail::{CreateLabelRequest, MailLabel, MailThread, WorkspaceSnapshot};
use crate::security::validation::{
    reject_header_injection, validate_label_color, validate_label_name,
};
use crate::state::AppState;

#[tauri::command]
pub fn get_workspace_snapshot(
    state: State<'_, AppState>,
    account_id: String,
) -> Result<WorkspaceSnapshot, AppError> {
    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    storage.get_workspace_snapshot(&account_id)
}

#[tauri::command]
pub fn list_threads(
    state: State<'_, AppState>,
    account_id: String,
    folder: Option<String>,
    label_id: Option<String>,
    unread_only: bool,
    search_query: Option<String>,
) -> Result<Vec<MailThread>, AppError> {
    let storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    storage.list_threads(
        &account_id,
        folder.as_deref(),
        label_id.as_deref(),
        unread_only,
        search_query.as_deref(),
    )
}

#[tauri::command]
pub fn mark_thread_read(
    state: State<'_, AppState>,
    account_id: String,
    thread_id: String,
    is_unread: bool,
) -> Result<(), AppError> {
    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    storage.mark_thread_read(&account_id, &thread_id, is_unread)
}

#[tauri::command]
pub fn toggle_thread_star(
    state: State<'_, AppState>,
    account_id: String,
    thread_id: String,
) -> Result<bool, AppError> {
    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    storage.toggle_thread_star(&account_id, &thread_id)
}

#[tauri::command]
pub fn move_thread_folder(
    state: State<'_, AppState>,
    account_id: String,
    thread_id: String,
    target_folder: String,
) -> Result<(), AppError> {
    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    storage.move_thread_folder(&account_id, &thread_id, &target_folder)
}

#[tauri::command]
pub fn snooze_thread(
    state: State<'_, AppState>,
    account_id: String,
    thread_id: String,
    snoozed_until_label: String,
    snoozed_until_at: Option<String>,
) -> Result<(), AppError> {
    let safe_label = reject_header_injection(&snoozed_until_label, "Snooze label")?;
    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    storage.snooze_thread(
        &account_id,
        &thread_id,
        &safe_label,
        snoozed_until_at.as_deref(),
    )
}

#[tauri::command]
pub fn delete_thread_permanently(
    state: State<'_, AppState>,
    account_id: String,
    thread_id: String,
) -> Result<(), AppError> {
    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    storage.delete_thread_permanently(&account_id, &thread_id)
}

#[tauri::command]
pub fn toggle_thread_label(
    state: State<'_, AppState>,
    account_id: String,
    thread_id: String,
    label_id: String,
) -> Result<Vec<String>, AppError> {
    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    storage.toggle_thread_label(&account_id, &thread_id, &label_id)
}

#[tauri::command]
pub fn create_label(
    state: State<'_, AppState>,
    request: CreateLabelRequest,
) -> Result<MailLabel, AppError> {
    let safe_name = validate_label_name(&request.name)?;
    let safe_color = validate_label_color(&request.color)?;
    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    storage.create_label(&request.account_id, &safe_name, &safe_color)
}

#[tauri::command]
pub fn delete_label(
    state: State<'_, AppState>,
    account_id: String,
    label_id: String,
) -> Result<(), AppError> {
    let mut storage = state
        .storage
        .lock()
        .map_err(|_| AppError::Internal("Storage lock poisoned.".into()))?;
    storage.delete_label(&account_id, &label_id)
}
