use std::sync::{Arc, Mutex};

use crate::security::secrets::SecretStore;
use crate::storage::MailStorage;

pub struct AppState {
    pub storage: Mutex<MailStorage>,
    pub secrets: Arc<dyn SecretStore>,
}

impl AppState {
    pub fn new(storage: MailStorage, secrets: Arc<dyn SecretStore>) -> Self {
        Self {
            storage: Mutex::new(storage),
            secrets,
        }
    }
}
