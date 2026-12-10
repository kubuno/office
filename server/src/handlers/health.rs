use axum::Json;
use serde_json::{json, Value};

/// Demo flag (`KUBUNO_DEMO_MODE`), read by the web UI.
pub async fn demo(axum::extract::State(state): axum::extract::State<crate::state::AppState>) -> Json<Value> {
    Json(json!({ "demo": state.settings.demo_mode }))
}

pub async fn health() -> Json<Value> {
    Json(json!({ "status": "ok", "module": "office" }))
}
