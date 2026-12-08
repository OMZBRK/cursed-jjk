//! Thin Tauri commands for the API "content" endpoints: patch notes,
//! rules, Discord linking, server status, local preferences. They all read
//! the JWT from the keyring and go through api::ApiClient — the frontend
//! never makes a direct HTTP call (see docs/launcher/ARCHITECTURE.md).

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Runtime, State};
use tauri_plugin_opener::OpenerExt;

use crate::api::{ApiError, ApiUser};
use crate::auth::AuthState;
use crate::storage::prefs::{self, Preferences};
use crate::storage::secrets::{SecretKey, StorageError};
use crate::tray::TrayState;

/// Error of the content commands. Crosses the IPC boundary as
/// `{ kind, message }` (see the `Serialize` impl below).
#[derive(Debug, thiserror::Error)]
pub enum ContentError {
    #[error("You are not signed in: sign in with Microsoft.")]
    NotAuthenticated,
    /// API error: the message already carries the cause.
    #[error(transparent)]
    Api(#[from] ApiError),
    #[error(transparent)]
    Storage(#[from] StorageError),
    /// Disk / system error, full message.
    #[error("{message}")]
    Io { message: String },
}

impl ContentError {
    pub fn kind(&self) -> &'static str {
        match self {
            Self::NotAuthenticated => "not_authenticated",
            Self::Api(e) => e.kind(),
            Self::Storage(_) => "storage",
            Self::Io { .. } => "io",
        }
    }
}

impl Serialize for ContentError {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        use serde::ser::SerializeStruct;
        let mut s = serializer.serialize_struct("ContentError", 2)?;
        s.serialize_field("kind", self.kind())?;
        s.serialize_field("message", &self.to_string())?;
        s.end()
    }
}

async fn jwt(state: &AuthState) -> Result<String, ContentError> {
    state
        .store
        .get(SecretKey::ApiAccessToken)?
        .ok_or(ContentError::NotAuthenticated)
}

// ──────────────────────────────────────────────────────
// Patch notes
// ──────────────────────────────────────────────────────

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct PatchNoteSummary {
    pub id: String,
    pub version: String,
    pub title: String,
    pub thumbnail: Option<String>,
    pub pinned: bool,
    pub published_at: String,
    pub excerpt: String,
}

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct PatchNoteListResponse {
    pub items: Vec<PatchNoteSummary>,
    pub total: u64,
}

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct PatchNoteDetail {
    pub id: String,
    pub version: String,
    pub title: String,
    pub thumbnail: Option<String>,
    pub pinned: bool,
    pub published_at: String,
    pub excerpt: String,
    pub content: String,
}

#[tauri::command]
pub async fn patchnotes_list(
    state: State<'_, AuthState>,
    page: Option<u32>,
    size: Option<u32>,
) -> Result<PatchNoteListResponse, ContentError> {
    let token = jwt(state.inner()).await?;
    let page = page.unwrap_or(1);
    let size = size.unwrap_or(10);
    state
        .api
        .get_json(&token, &format!("/patchnotes?page={page}&size={size}"))
        .await
        .map_err(ContentError::from)
}

#[tauri::command]
pub async fn patchnotes_detail(
    state: State<'_, AuthState>,
    id: String,
) -> Result<PatchNoteDetail, ContentError> {
    let token = jwt(state.inner()).await?;
    state
        .api
        .get_json(&token, &format!("/patchnotes/{id}"))
        .await
        .map_err(ContentError::from)
}

// ──────────────────────────────────────────────────────
// Reglement
// ──────────────────────────────────────────────────────

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct RulesDocument {
    pub version: String,
    pub content: String,
    pub published_at: String,
}

#[tauri::command]
pub async fn rules_current(state: State<'_, AuthState>) -> Result<RulesDocument, ContentError> {
    let token = jwt(state.inner()).await?;
    state
        .api
        .get_json(&token, "/rules/current")
        .await
        .map_err(ContentError::from)
}

// ──────────────────────────────────────────────────────
// Discord (liaison OAuth)
// ──────────────────────────────────────────────────────

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DiscordStartResponse {
    pub url: String,
    pub state: String,
}

/// Demande a l'API une URL d'autorisation Discord, l'ouvre dans le
/// navigateur systeme. La suite (callback) est geree cote API ; le
/// frontend polle ensuite `auth_me` pour detecter la liaison.
#[tauri::command]
pub async fn discord_link_start<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, AuthState>,
) -> Result<DiscordStartResponse, ContentError> {
    let token = jwt(state.inner()).await?;
    let resp: DiscordStartResponse = state
        .api
        .get_json(&token, "/auth/discord/start")
        .await
        .map_err(ContentError::from)?;
    app.opener()
        .open_url(&resp.url, None::<String>)
        .map_err(|e| ContentError::Io {
            message: format!("Impossible d'ouvrir ton navigateur pour lier Discord : {e}."),
        })?;
    Ok(resp)
}

#[tauri::command]
pub async fn discord_unlink(state: State<'_, AuthState>) -> Result<(), ContentError> {
    let token = jwt(state.inner()).await?;
    state
        .api
        .delete_no_content(&token, "/auth/discord/unlink")
        .await
        .map_err(ContentError::from)
}

// ──────────────────────────────────────────────────────
// Server status (ping Minecraft via API)
// ──────────────────────────────────────────────────────

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ServerPlayers {
    pub online: i32,
    pub max: i32,
}

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ServerStatus {
    pub online: bool,
    pub players: ServerPlayers,
    pub version: Option<String>,
    pub motd: Option<String>,
    pub latency_ms: Option<i64>,
    pub fetched_at: String,
}

/// Statut serveur via SLP. L'endpoint API est PUBLIC (pas de JWT) — on
/// l'appelle donc sans bearer pour qu'il marche aussi avant login si besoin.
#[tauri::command]
pub async fn server_status(state: State<'_, AuthState>) -> Result<ServerStatus, ContentError> {
    state
        .api
        .get_json_public("/server/status")
        .await
        .map_err(ContentError::from)
}

/// Refresh l'objet User côté frontend (utile après une liaison Discord
/// complétée dans le navigateur). Hit /v1/auth/me + met à jour le cache
/// in-memory du backend.
#[tauri::command]
pub async fn auth_me(state: State<'_, AuthState>) -> Result<ApiUser, ContentError> {
    let token = jwt(state.inner()).await?;
    let user: ApiUser = state.api.get_json(&token, "/auth/me").await?;
    state.set_user(Some(user.clone())).await;
    Ok(user)
}

// ──────────────────────────────────────────────────────
// Préférences locales
// ──────────────────────────────────────────────────────

#[tauri::command]
pub async fn prefs_get() -> Result<Preferences, ContentError> {
    prefs::load().await.map_err(|e| ContentError::Io {
        message: format!("Impossible de lire tes préférences : {e}"),
    })
}

#[tauri::command]
pub async fn prefs_set(
    value: Preferences,
    tray: State<'_, TrayState>,
) -> Result<Preferences, ContentError> {
    // Les champs internes (trayHintShown) restent ceux du disque : le front
    // ne les gère pas.
    let saved = prefs::update(|current| *current = value.with_internal_fields_of(current))
        .await
        .map_err(|e| ContentError::Io {
            message: format!("Impossible d'enregistrer tes préférences : {e}"),
        })?;
    // « Fermer = cacher » suit le réglage tout de suite, sans relire le disque.
    tray.apply_prefs(&saved);
    Ok(saved)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serialises_kind_and_message() {
        let json = serde_json::to_value(ContentError::NotAuthenticated).unwrap();
        assert_eq!(json["kind"], "not_authenticated");
        assert_eq!(
            json["message"],
            "You are not signed in: sign in with Microsoft."
        );
        // Exactly two fields: the frontend must not depend on anything else.
        assert_eq!(json.as_object().unwrap().len(), 2);
    }
}
