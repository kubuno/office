use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde_json::json;

#[derive(Debug, thiserror::Error)]
pub enum OfficeError {
    #[error("Non authentifié")]
    Unauthorized,

    #[error("Accès refusé")]
    Forbidden,

    /// Refused by an instance-wide policy the administrator set in the console.
    /// Distinct from `Forbidden` so the user reads WHY rather than a bare
    /// "access denied" - an administrative rule is not a permission bug.
    #[error("{0}")]
    PolicyDisabled(String),

    /// Refused because the instance is a public demo (`KUBUNO_DEMO_MODE`).
    #[error("Disabled in the demo")]
    DemoDisabled,

    #[error("Ressource introuvable: {0}")]
    NotFound(String),

    #[error("Données invalides: {0}")]
    Validation(String),

    #[error("Conflit: {0}")]
    Conflict(String),

    #[error("Précondition échouée (etag)")]
    PreconditionFailed,

    /// A save from a collaboration room that has been abandoned: the content was
    /// replaced from outside the room since (see `services::collab_epoch`).
    #[error("Document replaced since this session joined it (collab epoch {current})")]
    CollabEpochStale { current: i64 },

    #[error("Conversion échouée: {0}")]
    Conversion(String),

    #[error("Erreur base de données")]
    Database(#[from] sqlx::Error),

    #[error("Erreur interne")]
    Internal(#[from] anyhow::Error),
}

impl From<zip::result::ZipError> for OfficeError {
    fn from(e: zip::result::ZipError) -> Self {
        OfficeError::Conversion(e.to_string())
    }
}

impl From<std::io::Error> for OfficeError {
    fn from(e: std::io::Error) -> Self {
        OfficeError::Conversion(e.to_string())
    }
}

impl IntoResponse for OfficeError {
    fn into_response(self) -> Response {
        // The web reloads the replaced content on this answer: it carries the
        // current epoch so the client can tell its own room is the stale one.
        if let OfficeError::CollabEpochStale { current } = &self {
            return (
                StatusCode::CONFLICT,
                Json(json!({ "error": "COLLAB_EPOCH_STALE", "message": self.to_string(), "collab_epoch": current })),
            )
                .into_response();
        }
        if matches!(self, OfficeError::DemoDisabled) {
            return (
                StatusCode::FORBIDDEN,
                Json(json!({ "error": "DEMO_DISABLED", "message": self.to_string(), "demo": true })),
            )
                .into_response();
        }
        let (status, code, message) = match &self {
            OfficeError::Unauthorized  => (StatusCode::UNAUTHORIZED,         "UNAUTHORIZED", self.to_string()),
            OfficeError::Forbidden     => (StatusCode::FORBIDDEN,            "FORBIDDEN",    self.to_string()),
            OfficeError::PolicyDisabled(_) => (StatusCode::FORBIDDEN,        "POLICY_DISABLED", self.to_string()),
            OfficeError::DemoDisabled  => (StatusCode::FORBIDDEN,            "DEMO_DISABLED", self.to_string()),
            OfficeError::NotFound(_)   => (StatusCode::NOT_FOUND,            "NOT_FOUND",    self.to_string()),
            OfficeError::Validation(_) => (StatusCode::UNPROCESSABLE_ENTITY, "VALIDATION",   self.to_string()),
            OfficeError::Conflict(_)    => (StatusCode::CONFLICT,             "CONFLICT",     self.to_string()),
            OfficeError::PreconditionFailed => (StatusCode::PRECONDITION_FAILED, "PRECONDITION_FAILED", self.to_string()),
            OfficeError::CollabEpochStale { .. } => (StatusCode::CONFLICT, "COLLAB_EPOCH_STALE", self.to_string()),
            OfficeError::Conversion(_)  => (StatusCode::UNPROCESSABLE_ENTITY, "CONVERSION_ERROR", self.to_string()),
            OfficeError::Database(e) => {
                tracing::error!(error = %e, "Database error");
                (StatusCode::INTERNAL_SERVER_ERROR, "DATABASE_ERROR", "Erreur base de données".to_string())
            }
            OfficeError::Internal(e) => {
                tracing::error!(error = %e, "Internal error");
                (StatusCode::INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Erreur interne".to_string())
            }
        };
        (status, Json(json!({ "error": code, "message": message }))).into_response()
    }
}

pub type Result<T> = std::result::Result<T, OfficeError>;
