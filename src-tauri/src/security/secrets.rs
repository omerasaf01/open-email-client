use std::collections::HashMap;
use std::sync::Mutex;

use zeroize::Zeroizing;

use crate::error::AppError;

const KEYRING_SERVICE: &str = "open-mail";

/// Abstraction over credential storage so tests and restricted headless environments
/// do not touch plaintext files on disk.
pub trait SecretStore: Send + Sync {
    /// Persists a password for `account_id`. Returns `true` if persisted to the OS keyring,
    /// or `false` if held only in ephemeral process memory.
    fn store_password(&self, account_id: &str, password: &str) -> Result<bool, AppError>;
    fn get_password(&self, account_id: &str) -> Result<Zeroizing<String>, AppError>;
    fn delete_password(&self, account_id: &str) -> Result<(), AppError>;
}

pub struct HybridSecretStore {
    memory_fallback: Mutex<HashMap<String, Zeroizing<String>>>,
}

impl HybridSecretStore {
    pub fn new() -> Self {
        Self {
            memory_fallback: Mutex::new(HashMap::new()),
        }
    }
}

impl SecretStore for HybridSecretStore {
    fn store_password(&self, account_id: &str, password: &str) -> Result<bool, AppError> {
        if let Ok(entry) = keyring::Entry::new(KEYRING_SERVICE, account_id)
            && entry.set_password(password).is_ok()
        {
            if let Ok(mut guard) = self.memory_fallback.lock() {
                guard.remove(account_id);
            }
            return Ok(true);
        }

        let mut guard = self
            .memory_fallback
            .lock()
            .map_err(|_| AppError::Internal("Secret store lock poisoned.".into()))?;
        guard.insert(account_id.to_string(), Zeroizing::new(password.to_string()));
        Ok(false)
    }

    fn get_password(&self, account_id: &str) -> Result<Zeroizing<String>, AppError> {
        if let Ok(guard) = self.memory_fallback.lock()
            && let Some(secret) = guard.get(account_id)
        {
            return Ok(secret.clone());
        }

        if let Ok(entry) = keyring::Entry::new(KEYRING_SERVICE, account_id)
            && let Ok(secret) = entry.get_password()
        {
            return Ok(Zeroizing::new(secret));
        }

        Err(AppError::Auth(
            "Stored credentials were not found for this account. Please sign in again.".into(),
        ))
    }

    fn delete_password(&self, account_id: &str) -> Result<(), AppError> {
        if let Ok(mut guard) = self.memory_fallback.lock() {
            guard.remove(account_id);
        }

        if let Ok(entry) = keyring::Entry::new(KEYRING_SERVICE, account_id) {
            match entry.delete_credential() {
                Ok(()) | Err(keyring::Error::NoEntry) => {}
                Err(_) => {}
            }
        }
        Ok(())
    }
}

#[cfg(test)]
pub struct InMemorySecretStore {
    secrets: Mutex<HashMap<String, Zeroizing<String>>>,
}

#[cfg(test)]
impl InMemorySecretStore {
    pub fn new() -> Self {
        Self {
            secrets: Mutex::new(HashMap::new()),
        }
    }
}

#[cfg(test)]
impl SecretStore for InMemorySecretStore {
    fn store_password(&self, account_id: &str, password: &str) -> Result<bool, AppError> {
        let mut guard = self
            .secrets
            .lock()
            .map_err(|_| AppError::Internal("Secret store lock poisoned.".into()))?;
        guard.insert(account_id.to_string(), Zeroizing::new(password.to_string()));
        Ok(false)
    }

    fn get_password(&self, account_id: &str) -> Result<Zeroizing<String>, AppError> {
        let guard = self
            .secrets
            .lock()
            .map_err(|_| AppError::Internal("Secret store lock poisoned.".into()))?;
        guard
            .get(account_id)
            .cloned()
            .ok_or_else(|| AppError::Auth("Missing secret".into()))
    }

    fn delete_password(&self, account_id: &str) -> Result<(), AppError> {
        let mut guard = self
            .secrets
            .lock()
            .map_err(|_| AppError::Internal("Secret store lock poisoned.".into()))?;
        guard.remove(account_id);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stores_retrieves_and_deletes_secrets_in_memory() {
        let store = InMemorySecretStore::new();
        let persisted = store.store_password("acc-1", "app-pw-123").unwrap();
        assert!(!persisted);
        assert_eq!(store.get_password("acc-1").unwrap().as_str(), "app-pw-123");
        store.delete_password("acc-1").unwrap();
        assert!(store.get_password("acc-1").is_err());
    }
}
