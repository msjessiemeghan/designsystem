// Unity Explore Tailwind preset v0.1.4. Load dist/tokens.css first; values are CSS variables so light/dark and audiences keep working.
// tailwind.config.js -> presets: [require("./tailwind.preset.js")]
module.exports = { theme: { extend: {
  "colors": {
    "surface": {
      "page": "var(--ds-surface-page)",
      "chrome": "var(--ds-surface-chrome)",
      "raised": "var(--ds-surface-raised)",
      "card-alt": "var(--ds-surface-card-alt)",
      "nav-active": "var(--ds-surface-nav-active)",
      "sunken": "var(--ds-surface-sunken)",
      "hover": "var(--ds-surface-hover)",
      "brand-subtle": "var(--ds-surface-brand-subtle)",
      "input": "var(--ds-surface-input)",
      "muted": "var(--ds-surface-muted)",
      "chrome-hover": "var(--ds-surface-chrome-hover)",
      "doc-status": "var(--ds-surface-doc-status)",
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
      "strong": "var(--ds-border-strong)",
      "divider": "var(--ds-border-divider)",
      "focus": "var(--ds-border-focus)",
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
      "cta": "var(--ds-action-cta)",
      "on-cta": "var(--ds-action-on-cta)",
      "cta-hover": "var(--ds-action-cta-hover)",
      "primary": "var(--ds-action-primary)",
      "primary-hover": "var(--ds-action-primary-hover)",
      "on-primary": "var(--ds-action-on-primary)"
    },
    "category": {
      "gen-ed": {
        "surface": "var(--ds-category-gen-ed-surface)",
        "text": "var(--ds-category-gen-ed-text)"
      },
      "program-core": {
        "surface": "var(--ds-category-program-core-surface)",
        "text": "var(--ds-category-program-core-text)"
      },
      "electives": {
        "surface": "var(--ds-category-electives-surface)",
        "text": "var(--ds-category-electives-text)"
      },
      "environmental": {
        "surface": "var(--ds-category-environmental-surface)",
        "text": "var(--ds-category-environmental-text)"
      }
    },
    "progress": {
      "brand-fill": "var(--ds-progress-brand-fill)"
    },
    "accent": {
      "base": "var(--ds-accent-base)",
      "on": "var(--ds-accent-on)",
      "subtle": "var(--ds-accent-subtle)",
      "text": "var(--ds-accent-text)",
      "line": "var(--ds-accent-line)"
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
    "2xl": "var(--p-radius-2xl)",
    "xs": "var(--p-radius-xs)",
    "sm": "var(--p-radius-sm)",
    "md": "var(--p-radius-md)",
    "lg": "var(--p-radius-lg)",
    "xl": "var(--p-radius-xl)",
    "full": "var(--p-radius-full)",
    "container": "var(--ds-radius-container)"
  },
  "fontFamily": {
    "display": "var(--p-font-family-display)",
    "sans": "var(--p-font-family-sans)",
    "roboto": "var(--p-font-family-roboto)"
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
    "md": "768px",
    "lg": "1024px"
  }
} } };
