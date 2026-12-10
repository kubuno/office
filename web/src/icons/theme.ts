// Keeps the icon palette in step with the colour scheme of the host.
//
// The host writes the scheme of the active theme on the root element (inline
// `color-scheme`), and the `system` mode follows the OS. The palette of the
// icons is a set of CSS variables with a light and a dark value (tokens.css);
// this module mirrors the computed scheme into `data-oi-theme` on the root
// element, which selects the values. Importing the icons installs it once.

function scheme(): 'light' | 'dark' {
  return getComputedStyle(document.documentElement).colorScheme.includes('dark') ? 'dark' : 'light'
}

function sync(): void {
  const root = document.documentElement
  const next = scheme()
  if (root.dataset.oiTheme !== next) root.dataset.oiTheme = next
}

let installed = false

/** Starts mirroring the host colour scheme (idempotent, no-op outside a browser). */
export function installIconTheme(): void {
  if (installed || typeof document === 'undefined') return
  installed = true
  sync()
  // A theme switch rewrites the root element's inline style or class; the OS
  // toggle moves the media query without touching the DOM. Both are watched.
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'data-theme'] })
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', sync)
}

installIconTheme()
