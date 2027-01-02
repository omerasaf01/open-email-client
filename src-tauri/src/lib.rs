mod commands;
mod error;
mod mail;
mod models;
mod security;
mod state;
mod storage;

use std::sync::Arc;

use tauri::Manager;

use crate::commands::{auth, mail as mail_cmds, transport};
use crate::security::secrets::HybridSecretStore;
use crate::state::AppState;
use crate::storage::MailStorage;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .map_err(|err| format!("Failed to resolve app data directory: {err}"))?;
            let db_path = app_data_dir.join("open-mail.db");
            let storage = MailStorage::open(&db_path)?;
            let secrets = Arc::new(HybridSecretStore::new());
            app.manage(AppState::new(storage, secrets));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            auth::get_provider_presets_cmd,
            auth::list_accounts,
            auth::sign_in_account,
            auth::sign_in_demo,
            auth::sign_out_account,
            mail_cmds::get_workspace_snapshot,
            mail_cmds::list_threads,
            mail_cmds::mark_thread_read,
            mail_cmds::toggle_thread_star,
            mail_cmds::move_thread_folder,
            mail_cmds::snooze_thread,
            mail_cmds::delete_thread_permanently,
            mail_cmds::toggle_thread_label,
            mail_cmds::create_label,
            mail_cmds::delete_label,
            transport::sync_account,
            transport::send_message,
            transport::reply_to_thread,
            transport::save_draft,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
