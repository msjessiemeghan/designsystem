// Jessie Lacey Tailwind preset v0.3.0. Load dist/tokens.css first; values are CSS variables so light/dark and audiences keep working.
// tailwind.config.js -> presets: [require("./tailwind.preset.js")]
module.exports = { theme: { extend: {
  "colors": {
    "role": {
      "ground": "var(--ds-role-ground)",
      "ink": "var(--ds-role-ink)",
      "muted": "var(--ds-role-muted)",
      "accent": "var(--ds-role-accent)",
      "bloom": "var(--ds-role-bloom)",
      "rule": "var(--ds-role-rule)",
      "focus": "var(--ds-role-focus)",
      "mark": "var(--ds-role-mark)"
    },
    "surface": {
      "page": "var(--ds-surface-page)",
      "raised": "var(--ds-surface-raised)",
      "card-alt": "var(--ds-surface-card-alt)",
      "chrome": "var(--ds-surface-chrome)",
      "nav-active": "var(--ds-surface-nav-active)",
      "chrome-hover": "var(--ds-surface-chrome-hover)",
      "sunken": "var(--ds-surface-sunken)",
      "hover": "var(--ds-surface-hover)",
      "brand-subtle": "var(--ds-surface-brand-subtle)",
      "input": "var(--ds-surface-input)",
      "muted": "var(--ds-surface-muted)",
      "deep": "var(--ds-surface-deep)",
      "overlay": "var(--ds-surface-overlay)"
    },
    "text": {
      "default": "var(--ds-text-default)",
      "body": "var(--ds-text-body)",
      "subtle": "var(--ds-text-subtle)",
      "muted": "var(--ds-text-muted)",
      "disabled": "var(--ds-text-disabled)",
      "heading": "var(--ds-text-heading)",
      "on-chrome": "var(--ds-text-on-chrome)",
      "link": "var(--ds-text-link)",
      "link-on-tint": "var(--ds-text-link-on-tint)"
    },
    "border": {
      "default": "var(--ds-border-default)",
      "divider": "var(--ds-border-divider)",
      "focus": "var(--ds-border-focus)",
      "strong": "var(--ds-border-strong)",
      "brand-subtle": "var(--ds-border-brand-subtle)",
      "warning": "var(--ds-border-warning)",
      "input": "var(--ds-border-input)"
    },
    "status": {
      "success": {
        "surface": "var(--ds-status-success-surface)",
        "subtle": "var(--ds-status-success-subtle)",
        "emphasis": "var(--ds-status-success-emphasis)",
        "text": "var(--ds-status-success-text)",
        "base": "var(--ds-status-success-base)"
      },
      "warning": {
        "surface": "var(--ds-status-warning-surface)",
        "emphasis": "var(--ds-status-warning-emphasis)",
        "text": "var(--ds-status-warning-text)",
        "base": "var(--ds-status-warning-base)"
      },
      "error": {
        "surface": "var(--ds-status-error-surface)",
        "text": "var(--ds-status-error-text)",
        "base": "var(--ds-status-error-base)"
      },
      "info": {
        "surface": "var(--ds-status-info-surface)",
        "text": "var(--ds-status-info-text)",
        "base": "var(--ds-status-info-base)"
      },
      "review": {
        "surface": "var(--ds-status-review-surface)",
        "text": "var(--ds-status-review-text)",
        "surface-hover": "var(--ds-status-review-surface-hover)"
      },
      "hold": {
        "surface": "var(--ds-status-hold-surface)",
        "text": "var(--ds-status-hold-text)"
      },
      "pending": {
        "surface": "var(--ds-status-pending-surface)",
        "text": "var(--ds-status-pending-text)"
      },
      "incomplete": {
        "surface": "var(--ds-status-incomplete-surface)",
        "text": "var(--ds-status-incomplete-text)"
      }
    },
    "action": {
      "primary": "var(--ds-action-primary)",
      "primary-hover": "var(--ds-action-primary-hover)",
      "on-primary": "var(--ds-action-on-primary)",
      "cta": "var(--ds-action-cta)",
      "cta-hover": "var(--ds-action-cta-hover)",
      "on-cta": "var(--ds-action-on-cta)"
    },
    "progress": {
      "brand-fill": "var(--ds-progress-brand-fill)"
    }
  },
  "spacing": {
    "0": "var(--p-space-0)",
    "25": "var(--p-space-25)",
    "50": "var(--p-space-50)",
    "75": "var(--p-space-75)",
    "100": "var(--p-space-100)",
    "200": "var(--p-space-200)",
    "250": "var(--p-space-250)",
    "300": "var(--p-space-300)",
    "400": "var(--p-space-400)",
    "500": "var(--p-space-500)",
    "600": "var(--p-space-600)",
    "700": "var(--p-space-700)",
    "800": "var(--p-space-800)",
    "900": "var(--p-space-900)",
    "1000": "var(--p-space-1000)"
  },
  "borderRadius": {
    "xs": "var(--p-radius-xs)",
    "sm": "var(--p-radius-sm)",
    "md": "var(--p-radius-md)",
    "lg": "var(--p-radius-lg)",
    "xl": "var(--p-radius-xl)",
    "full": "var(--p-radius-full)",
    "control": "var(--p-radius-control)",
    "button": "var(--p-radius-button)",
    "container": "var(--ds-radius-container)"
  },
  "fontFamily": {
    "display": "var(--p-font-family-display)",
    "sans": "var(--p-font-family-sans)"
  },
  "fontSize": {
    "100": "var(--p-font-size-100)",
    "200": "var(--p-font-size-200)",
    "300": "var(--p-font-size-300)",
    "400": "var(--p-font-size-400)",
    "500": "var(--p-font-size-500)",
    "600": "var(--p-font-size-600)",
    "700": "var(--p-font-size-700)",
    "800": "var(--p-font-size-800)",
    "900": "var(--p-font-size-900)"
  },
  "screens": {
    "sm": "640px",
    "md": "832px",
    "lg": "1024px"
  }
} } };
