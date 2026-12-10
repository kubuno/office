//! The top-level view (`.kbview`): the document window, next to its code-behind, and the tests
//! over the views and their resources.

pub mod document_window;
pub mod link_dialog;
pub mod note_dialog;
pub mod review_dialog;

#[cfg(test)]
mod view_tests;
