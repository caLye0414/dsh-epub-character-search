/** Built runtime artifact: assemble with `python3 scripts/build-client.py`. */
window.__ModuleLoader__.load({
  id: "@calye0414/dsh-epub-character-search",
  factory(require) {
    'use strict'
    const React = require('react')
    const h = React.createElement
    const CLIENT_STYLES = ".epubx-page,\n.epubx-page * {\n  box-sizing: border-box;\n}\n\n.epubx-page {\n  display: flex;\n  flex-direction: column;\n  width: 100%;\n  height: 100%;\n  min-width: 0;\n  min-height: 0;\n  overflow: hidden;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-base);\n  font-size: 14px;\n  line-height: 1.6;\n  text-align: left;\n}\n\n/* Zero-specificity reset: component classes below must be able to set color\n   (a page-scoped type selector used to override .epubx-btn-primary, leaving\n   dark text on the dark primary background). */\n:where(.epubx-page) :where(button, input, select, textarea) {\n  font: inherit;\n  color: inherit;\n}\n\n.epubx-page button {\n  cursor: pointer;\n}\n\n.epubx-page button:disabled {\n  cursor: not-allowed;\n  opacity: 0.55;\n}\n\n.epubx-page :focus-visible {\n  outline: 2px solid var(--dsw-alias-brand-primary);\n  outline-offset: 2px;\n}\n\n.epubx-visually-hidden {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  padding: 0;\n  margin: -1px;\n  overflow: hidden;\n  clip: rect(0, 0, 0, 0);\n  white-space: nowrap;\n  border: 0;\n}\n\n/* ── Page header ─────────────────────────────────────────────────────────── */\n.epubx-header {\n  flex: none;\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px 24px;\n  padding: 24px clamp(20px, 4vw, 40px) 16px;\n  border-bottom: 1px solid var(--dsw-alias-border-l1);\n  background: var(--dsw-alias-bg-base);\n}\n\n[data-platform='darwin'] .epubx-header {\n  padding-top: calc(24px + var(--dsh-frame-top-clearance, 0px));\n}\n\n.epubx-titleblock {\n  flex: 1 1 320px;\n  min-width: 0;\n}\n\n.epubx-title-row {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px 10px;\n}\n\n.epubx-title {\n  margin: 0;\n  min-width: 0;\n  max-width: 100%;\n  font-size: 20px;\n  line-height: 28px;\n  font-weight: 500;\n  overflow-wrap: anywhere;\n}\n\n.epubx-badge {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  height: 22px;\n  padding: 0 8px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 999px;\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  line-height: 20px;\n  font-weight: 500;\n  white-space: nowrap;\n}\n\n.epubx-subtitle {\n  margin: 3px 0 0;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 13px;\n  line-height: 20px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-header-actions {\n  display: flex;\n  flex: 0 1 auto;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 8px;\n  min-width: 0;\n}\n\n.epubx-rootpill {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  max-width: min(360px, 38vw);\n  height: 32px;\n  padding: 0 10px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 8px;\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 20px;\n}\n\n.epubx-rootpill-text {\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.epubx-top-progress {\n  flex: none;\n  padding: 0 clamp(20px, 4vw, 40px);\n  margin-top: 8px;\n}\n\n/* ── Buttons, inputs and progress ───────────────────────────────────────── */\n.epubx-btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 6px;\n  min-height: 32px;\n  padding: 0 12px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 8px;\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 20px;\n  font-weight: 500;\n  white-space: nowrap;\n  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;\n}\n\n.epubx-btn:hover:not(:disabled) {\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, var(--dsw-alias-bg-layer-1));\n}\n\n.epubx-btn-primary,\n.epubx-btn-ai {\n  /* Keep text on the same surface/label tokens as ordinary buttons. Some\n     themes make brand-primary and bg-base equally light, which made the old\n     solid-fill primary button blank; a tinted raised surface stays readable. */\n  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 70%, var(--dsw-alias-border-l2));\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-bg-layer-1));\n  color: var(--dsw-alias-label-primary);\n}\n\n.epubx-btn-primary:hover:not(:disabled),\n.epubx-btn-ai:hover:not(:disabled) {\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, var(--dsw-alias-bg-layer-1));\n  border-color: var(--dsw-alias-brand-primary);\n}\n\n.epubx-btn-ghost {\n  border-color: transparent;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.epubx-btn-ghost:hover:not(:disabled) {\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);\n  color: var(--dsw-alias-label-primary);\n}\n\n.epubx-btn-sm {\n  min-height: 28px;\n  padding: 0 9px;\n  border-radius: 7px;\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.epubx-input {\n  height: 34px;\n  min-width: 0;\n  padding: 0 10px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 8px;\n  background: var(--dsw-alias-bg-base);\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 20px;\n}\n\n.epubx-input::placeholder {\n  color: var(--dsw-alias-label-caption);\n}\n\n.epubx-input:focus {\n  outline: none;\n  border-color: var(--dsw-alias-brand-primary);\n  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);\n}\n\n.epubx-input:disabled {\n  opacity: 0.6;\n  cursor: not-allowed;\n}\n\n.epubx-input-grow {\n  flex: 1 1 280px;\n}\n\n.epubx-field-row {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n}\n\n.epubx-label {\n  display: block;\n  margin: 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n  font-weight: 600;\n  letter-spacing: 0.01em;\n}\n\n.epubx-progress {\n  position: relative;\n  flex: none;\n  width: 100%;\n  height: 3px;\n  overflow: hidden;\n  border-radius: 999px;\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent);\n}\n\n.epubx-progress-bar {\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  left: 0;\n  width: 36%;\n  border-radius: inherit;\n  background: var(--dsw-alias-brand-primary);\n  animation: epubx-indeterminate 1.35s ease-in-out infinite;\n}\n\n@keyframes epubx-indeterminate {\n  0% { transform: translateX(-110%); }\n  55% { transform: translateX(150%); }\n  100% { transform: translateX(300%); }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .epubx-progress-bar {\n    width: 100%;\n    opacity: 0.5;\n    animation: none;\n  }\n}\n\n/* ── Notices and inline feedback ─────────────────────────────────────────── */\n.epubx-notices {\n  flex: none;\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 12px clamp(20px, 4vw, 40px) 0;\n}\n\n.epubx-banner {\n  display: flex;\n  align-items: flex-start;\n  gap: 8px;\n  padding: 9px 10px 9px 12px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 10px;\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 20px;\n}\n\n.epubx-banner-icon {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  margin-top: 2px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.epubx-banner-text {\n  flex: 1 1 auto;\n  min-width: 0;\n  overflow-wrap: anywhere;\n}\n\n.epubx-banner-close {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  justify-content: center;\n  width: 24px;\n  height: 24px;\n  margin-top: -2px;\n  padding: 0;\n  border: 0;\n  border-radius: 6px;\n  background: transparent;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.epubx-banner-close:hover {\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);\n  color: var(--dsw-alias-label-primary);\n}\n\n.epubx-banner-success {\n  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 32%, var(--dsw-alias-border-l1));\n  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 7%, var(--dsw-alias-bg-layer-1));\n}\n\n.epubx-banner-success .epubx-banner-icon {\n  color: var(--dsw-alias-state-success-primary);\n}\n\n.epubx-banner-error {\n  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 36%, var(--dsw-alias-border-l1));\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, var(--dsw-alias-bg-layer-1));\n}\n\n.epubx-banner-error .epubx-banner-icon {\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.epubx-banner-warn {\n  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 38%, var(--dsw-alias-border-l1));\n  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 7%, var(--dsw-alias-bg-layer-1));\n}\n\n.epubx-banner-warn .epubx-banner-icon {\n  color: var(--dsw-alias-state-warn-primary);\n}\n\n.epubx-inline-error {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  margin: 0;\n  padding: 8px 10px;\n  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 34%, var(--dsw-alias-border-l1));\n  border-radius: 9px;\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, var(--dsw-alias-bg-layer-1));\n  color: var(--dsw-alias-label-primary);\n  font-size: 12px;\n  line-height: 19px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-inline-loading {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 10px 12px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 10px;\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n/* ── First-run setup and centered states ─────────────────────────────────── */\n.epubx-setup-wrap {\n  flex: 1 1 auto;\n  min-height: 0;\n  overflow: auto;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  padding: 32px 20px 52px;\n}\n\n.epubx-setup-card {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  width: min(660px, 100%);\n  padding: 28px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 16px;\n  background: var(--dsw-alias-bg-layer-1);\n}\n\n.epubx-setup-icon {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  width: 44px;\n  height: 44px;\n  border-radius: 12px;\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent);\n  color: var(--dsw-alias-label-primary);\n}\n\n.epubx-setup-title {\n  margin: 0;\n  font-size: 18px;\n  line-height: 26px;\n  font-weight: 600;\n}\n\n.epubx-setup-desc {\n  margin: 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 21px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-setup-field {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  margin-top: 4px;\n}\n\n.epubx-setup-hint {\n  margin: 0;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.epubx-center-state {\n  flex: 1 1 auto;\n  min-height: 0;\n  overflow: auto;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  padding: 32px 20px 52px;\n}\n\n.epubx-center-card {\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 10px;\n  width: min(460px, 100%);\n  padding: 24px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 14px;\n  background: var(--dsw-alias-bg-layer-1);\n}\n\n.epubx-center-title {\n  margin: 0;\n  font-size: 16px;\n  line-height: 24px;\n  font-weight: 600;\n}\n\n.epubx-center-desc {\n  margin: 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 20px;\n  overflow-wrap: anywhere;\n}\n\n/* ── Settings panel ──────────────────────────────────────────────────────── */\n.epubx-settings {\n  flex: none;\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  margin: 12px clamp(16px, 3vw, 32px) 0;\n  padding: 14px 16px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 12px;\n  background: var(--dsw-alias-bg-layer-1);\n}\n\n.epubx-settings-title {\n  margin: 0;\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 600;\n}\n\n.epubx-settings-desc {\n  margin: 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 19px;\n  overflow-wrap: anywhere;\n}\n\n/* ── Main two-pane workspace ─────────────────────────────────────────────── */\n.epubx-workspace {\n  flex: 1 1 auto;\n  min-width: 0;\n  min-height: 0;\n  display: grid;\n  grid-template-columns: minmax(0, min(var(--epubx-side-width, 500px), calc(100% - 470px))) 10px minmax(0, 1fr);\n  overflow: hidden;\n}\n\n.epubx-side {\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n  min-width: 0;\n  min-height: 0;\n  overflow-y: auto;\n  padding: 16px clamp(14px, 2vw, 20px) 28px;\n  background: var(--dsw-alias-bg-base);\n  scrollbar-gutter: stable;\n}\n\n.epubx-splitter {\n  position: relative;\n  z-index: 2;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  min-width: 10px;\n  border-right: 1px solid var(--dsw-alias-border-l1);\n  border-left: 1px solid var(--dsw-alias-border-l1);\n  background: var(--dsw-alias-bg-base);\n  color: var(--dsw-alias-label-caption);\n  cursor: col-resize;\n  touch-action: none;\n  user-select: none;\n}\n\n.epubx-splitter-grip {\n  width: 3px;\n  height: 38px;\n  border-radius: 999px;\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 24%, transparent);\n  transition: background-color 0.15s ease, height 0.15s ease;\n}\n\n.epubx-splitter:hover .epubx-splitter-grip,\n.epubx-splitter:focus-visible .epubx-splitter-grip {\n  height: 54px;\n  background: var(--dsw-alias-brand-primary);\n}\n\n.epubx-splitter:focus-visible {\n  outline: 2px solid var(--dsw-alias-brand-primary);\n  outline-offset: -2px;\n}\n\n/* ── Persistent chat reading context ─────────────────────────────────────── */\n.epubx-context-card {\n  display: flex;\n  flex-direction: column;\n  gap: 7px;\n  padding: 11px 12px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 12px;\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 3%, var(--dsw-alias-bg-layer-1));\n}\n\n.epubx-context-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.epubx-context-title {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  line-height: 17px;\n  font-weight: 600;\n  letter-spacing: 0.02em;\n}\n\n.epubx-context-badge {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  min-height: 20px;\n  padding: 0 7px;\n  border-radius: 999px;\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  line-height: 18px;\n  font-weight: 600;\n  white-space: nowrap;\n}\n\n.epubx-context-badge-limited,\n.epubx-context-badge-warn {\n  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 22%, transparent);\n  color: var(--dsw-alias-label-primary);\n}\n\n.epubx-context-book {\n  display: -webkit-box;\n  margin: 0;\n  overflow: hidden;\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 19px;\n  font-weight: 600;\n  overflow-wrap: anywhere;\n  -webkit-box-orient: vertical;\n  -webkit-line-clamp: 2;\n}\n\n.epubx-context-desc {\n  margin: 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-context-actions {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px 10px;\n}\n\n.epubx-context-note {\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 11px;\n  line-height: 16px;\n}\n\n.epubx-context-progress-form {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n}\n\n.epubx-context-progress-label {\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.epubx-progress-input {\n  width: 68px;\n  height: 28px;\n  padding: 0 6px;\n  border-radius: 7px;\n  font-size: 12px;\n  line-height: 18px;\n  text-align: center;\n}\n\n.epubx-context-progress-total {\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 12px;\n  line-height: 18px;\n  white-space: nowrap;\n}\n\n.epubx-context-clear {\n  display: flex;\n  justify-content: flex-start;\n}\n\n.epubx-book-section {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  min-width: 0;\n}\n\n.epubx-select {\n  width: 100%;\n  height: 36px;\n  min-width: 0;\n  padding: 0 10px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 9px;\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 20px;\n  font-weight: 500;\n  text-overflow: ellipsis;\n}\n\n/* ── Book picker: flat list / display-only category folders ─────────────── */\n.epubx-book-picker-head {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px 10px;\n  min-width: 0;\n}\n\n.epubx-view-switch {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  gap: 2px;\n  padding: 2px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 8px;\n  background: var(--dsw-alias-bg-layer-1);\n}\n\n.epubx-view-btn {\n  min-height: 24px;\n  padding: 0 8px;\n  border: 0;\n  border-radius: 6px;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  line-height: 18px;\n  font-weight: 500;\n  white-space: nowrap;\n}\n\n.epubx-view-btn:hover:not(:disabled) {\n  color: var(--dsw-alias-label-primary);\n}\n\n.epubx-view-btn.is-active {\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, var(--dsw-alias-bg-base));\n  color: var(--dsw-alias-label-primary);\n  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 32%, transparent);\n}\n\n.epubx-group-picker {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  min-width: 0;\n}\n\n.epubx-group-toolbar {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n\n.epubx-group-intro {\n  margin: 0;\n  padding: 8px 10px;\n  border: 1px dashed var(--dsw-alias-border-l2);\n  border-radius: 9px;\n  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 60%, transparent);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-group-shelves {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  min-width: 0;\n}\n\n.epubx-group-shelf {\n  min-width: 0;\n  overflow: hidden;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 10px;\n  background: var(--dsw-alias-bg-layer-1);\n}\n\n.epubx-group-shelf-ungrouped {\n  border-style: dashed;\n  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 60%, var(--dsw-alias-bg-base));\n}\n\n.epubx-group-head {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  min-width: 0;\n  padding-right: 5px;\n}\n\n.epubx-group-toggle {\n  display: flex;\n  flex: 1 1 auto;\n  align-items: center;\n  gap: 5px;\n  min-width: 0;\n  min-height: 36px;\n  padding: 5px 4px 5px 8px;\n  border: 0;\n  border-radius: 7px;\n  background: transparent;\n  color: var(--dsw-alias-label-primary);\n  text-align: left;\n}\n\n.epubx-group-toggle:hover {\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);\n}\n\n.epubx-group-toggle > svg:first-child {\n  flex: none;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.epubx-group-toggle > svg:nth-child(2) {\n  flex: none;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.epubx-group-name {\n  min-width: 0;\n  overflow: hidden;\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 20px;\n  font-weight: 600;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.epubx-group-count {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  justify-content: center;\n  min-width: 20px;\n  height: 18px;\n  padding: 0 6px;\n  border-radius: 999px;\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 11px;\n  line-height: 18px;\n  font-variant-numeric: tabular-nums;\n}\n\n.epubx-group-current {\n  flex: none;\n  color: var(--dsw-alias-brand-primary);\n  font-size: 11px;\n  line-height: 18px;\n  font-weight: 600;\n}\n\n.epubx-group-put {\n  flex: none;\n  white-space: nowrap;\n}\n\n.epubx-group-actions {\n  display: flex;\n  flex: none;\n  align-items: center;\n  gap: 2px;\n}\n\n.epubx-icon-btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 26px;\n  height: 26px;\n  padding: 0;\n  border: 0;\n  border-radius: 6px;\n  background: transparent;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.epubx-icon-btn:hover:not(:disabled) {\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);\n  color: var(--dsw-alias-label-primary);\n}\n\n.epubx-icon-btn-danger:hover:not(:disabled) {\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.epubx-group-books {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  margin: 0;\n  padding: 4px 6px 6px;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n  list-style: none;\n}\n\n.epubx-group-books li {\n  min-width: 0;\n  margin: 0;\n}\n\n.epubx-group-book {\n  display: flex;\n  align-items: flex-start;\n  gap: 6px;\n  width: 100%;\n  min-width: 0;\n  padding: 6px 7px 6px 8px;\n  border: 0;\n  border-radius: 7px;\n  background: transparent;\n  color: var(--dsw-alias-label-primary);\n  text-align: left;\n}\n\n.epubx-group-book:hover {\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);\n}\n\n.epubx-group-book.is-selected {\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent);\n}\n\n.epubx-group-book-mark {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  justify-content: center;\n  width: 15px;\n  height: 19px;\n  color: var(--dsw-alias-brand-primary);\n}\n\n.epubx-group-book-text {\n  display: flex;\n  flex: 1 1 auto;\n  flex-direction: column;\n  gap: 1px;\n  min-width: 0;\n}\n\n.epubx-group-book-title {\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 19px;\n  font-weight: 500;\n  overflow-wrap: anywhere;\n}\n\n.epubx-group-book.is-selected .epubx-group-book-title {\n  font-weight: 600;\n}\n\n.epubx-group-book-authors {\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 11px;\n  line-height: 16px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-group-empty {\n  margin: 0;\n  padding: 3px 10px 10px 31px;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 12px;\n  line-height: 18px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-group-form {\n  display: flex;\n  flex: 1 1 100%;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n}\n\n.epubx-group-rename {\n  padding: 6px 6px 6px 8px;\n}\n\n.epubx-group-name-input {\n  flex: 1 1 140px;\n  height: 30px;\n  font-size: 12px;\n}\n\n.epubx-group-form-error {\n  flex: 1 1 100%;\n  margin: 0;\n  color: var(--dsw-alias-state-error-primary);\n  font-size: 11px;\n  line-height: 16px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-group-confirm {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  margin: 0 6px 6px;\n  padding: 9px 10px;\n  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 34%, var(--dsw-alias-border-l1));\n  border-radius: 8px;\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, var(--dsw-alias-bg-base));\n}\n\n.epubx-group-confirm p {\n  margin: 0;\n  color: var(--dsw-alias-label-primary);\n  font-size: 12px;\n  line-height: 18px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-group-confirm p.epubx-group-confirm-error {\n  color: var(--dsw-alias-state-error-primary);\n  font-size: 11px;\n  line-height: 16px;\n}\n\n.epubx-group-confirm-actions {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n}\n\n.epubx-btn-danger {\n  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, var(--dsw-alias-border-l2));\n  background: transparent;\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.epubx-btn-danger:hover:not(:disabled) {\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);\n}\n\n.epubx-book-assign {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n\n.epubx-assign-label {\n  flex: none;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n  font-weight: 600;\n}\n\n.epubx-group-assign-select {\n  flex: 1 1 auto;\n  height: 32px;\n}\n\n.epubx-groups-note {\n  line-height: 16px;\n}\n\n.epubx-book-card {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  padding: 12px 14px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 12px;\n  background: var(--dsw-alias-bg-layer-1);\n}\n\n.epubx-book-title {\n  margin: 0;\n  font-size: 15px;\n  line-height: 22px;\n  font-weight: 600;\n  overflow-wrap: anywhere;\n}\n\n.epubx-book-authors {\n  margin: 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 20px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-book-meta {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 4px 12px;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.epubx-status {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.epubx-status-warn {\n  color: var(--dsw-alias-label-primary);\n}\n\n.epubx-dot {\n  flex: none;\n  width: 7px;\n  height: 7px;\n  border-radius: 50%;\n  background: var(--dsw-alias-state-success-primary);\n}\n\n.epubx-dot-warn {\n  background: var(--dsw-alias-state-warn-primary);\n}\n\n.epubx-book-actions {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px 10px;\n  margin-top: 2px;\n}\n\n.epubx-note {\n  margin: 0;\n  color: var(--dsw-alias-label-caption);\n  font-size: 11px;\n  line-height: 17px;\n  overflow-wrap: anywhere;\n}\n\n/* ── Tabs ────────────────────────────────────────────────────────────────── */\n.epubx-tabs {\n  display: flex;\n  gap: 2px;\n  margin-top: 2px;\n  border-bottom: 1px solid var(--dsw-alias-border-l1);\n}\n\n.epubx-tab {\n  position: relative;\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  min-height: 36px;\n  padding: 0 10px;\n  border: 0;\n  border-radius: 8px 8px 0 0;\n  background: transparent;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 13px;\n  line-height: 20px;\n  font-weight: 500;\n  white-space: nowrap;\n}\n\n.epubx-tab:hover {\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);\n  color: var(--dsw-alias-label-primary);\n}\n\n.epubx-tab[aria-selected='true'] {\n  color: var(--dsw-alias-label-primary);\n}\n\n.epubx-tab[aria-selected='true']::after {\n  content: '';\n  position: absolute;\n  right: 10px;\n  bottom: -1px;\n  left: 10px;\n  height: 2px;\n  border-radius: 2px 2px 0 0;\n  background: var(--dsw-alias-brand-primary);\n}\n\n.epubx-tab-count {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  min-width: 20px;\n  height: 18px;\n  padding: 0 5px;\n  border-radius: 999px;\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  line-height: 18px;\n  font-weight: 500;\n}\n\n.epubx-tabpanel {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  min-width: 0;\n}\n\n.epubx-tabpanel[hidden] {\n  display: none;\n}\n\n/* ── Search ──────────────────────────────────────────────────────────────── */\n.epubx-search-form {\n  display: flex;\n  align-items: stretch;\n  gap: 8px;\n}\n\n.epubx-search-box {\n  position: relative;\n  flex: 1 1 auto;\n  min-width: 0;\n}\n\n.epubx-search-box .epubx-input {\n  width: 100%;\n  height: 38px;\n  padding-left: 34px;\n  border-radius: 9px;\n  background: var(--dsw-alias-bg-layer-1);\n}\n\n.epubx-search-icon {\n  position: absolute;\n  top: 50%;\n  left: 11px;\n  display: inline-flex;\n  transform: translateY(-50%);\n  color: var(--dsw-alias-label-caption);\n  pointer-events: none;\n}\n\n.epubx-search-submit {\n  flex: none;\n  min-height: 38px;\n  padding: 0 16px;\n  border-radius: 9px;\n}\n\n.epubx-locate-form {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n}\n\n.epubx-locate-input {\n  display: block;\n  width: 100%;\n  min-height: 96px;\n  max-height: 280px;\n  padding: 10px 12px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 10px;\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 1.7;\n  resize: vertical;\n}\n\n.epubx-locate-input::placeholder {\n  color: var(--dsw-alias-label-caption);\n}\n\n.epubx-locate-input:focus {\n  outline: none;\n  border-color: var(--dsw-alias-brand-primary);\n  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);\n}\n\n.epubx-locate-input:disabled {\n  opacity: 0.6;\n  cursor: not-allowed;\n}\n\n.epubx-locate-actions {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.epubx-locate-actions .epubx-local-note {\n  margin: 0;\n}\n\n.epubx-locate-submit {\n  flex: none;\n  min-height: 36px;\n  padding: 0 18px;\n}\n\n.epubx-local-note {\n  display: flex;\n  align-items: flex-start;\n  gap: 6px;\n  margin: -2px 0 0;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.epubx-local-note > svg {\n  margin-top: 2px;\n}\n\n.epubx-search-summary {\n  margin: 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 20px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-search-expanded {\n  margin: 0;\n  padding: 8px 10px;\n  border-radius: 8px;\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 6%, transparent);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 19px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-placeholder {\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 5px;\n  padding: 16px;\n  border: 1px dashed var(--dsw-alias-border-l2);\n  border-radius: 12px;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.epubx-placeholder-icon {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  width: 30px;\n  height: 30px;\n  margin-bottom: 3px;\n  border-radius: 9px;\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.epubx-placeholder-title {\n  margin: 0;\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 20px;\n  font-weight: 600;\n  overflow-wrap: anywhere;\n}\n\n.epubx-placeholder-desc {\n  margin: 0;\n  font-size: 12px;\n  line-height: 19px;\n  overflow-wrap: anywhere;\n}\n\n/* ── Hits ────────────────────────────────────────────────────────────────── */\n.epubx-hits {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  padding: 0;\n  margin: 0;\n  list-style: none;\n}\n\n.epubx-hit {\n  overflow: hidden;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 12px;\n  background: var(--dsw-alias-bg-layer-1);\n  transition: border-color 0.15s ease, background-color 0.15s ease;\n}\n\n.epubx-hit:hover {\n  border-color: var(--dsw-alias-border-l2);\n}\n\n.epubx-hit-first {\n  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, var(--dsw-alias-border-l1));\n}\n\n.epubx-hit-active {\n  border-color: var(--dsw-alias-brand-primary);\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 4%, var(--dsw-alias-bg-layer-1));\n}\n\n.epubx-hit-main {\n  display: flex;\n  flex-direction: column;\n  align-items: stretch;\n  gap: 7px;\n  width: 100%;\n  padding: 11px 12px 10px;\n  border: 0;\n  border-radius: 0;\n  background: transparent;\n  color: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n\n.epubx-hit-main:hover {\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent);\n}\n\n.epubx-hit-head {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 5px 7px;\n  min-width: 0;\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.epubx-hit-order {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  justify-content: center;\n  min-width: 20px;\n  height: 20px;\n  padding: 0 5px;\n  border-radius: 6px;\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  font-weight: 600;\n}\n\n.epubx-first-badge {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  height: 20px;\n  padding: 0 7px;\n  border-radius: 6px;\n  background: var(--dsw-alias-brand-primary);\n  color: var(--dsw-alias-bg-base);\n  font-size: 11px;\n  font-weight: 600;\n  white-space: nowrap;\n}\n\n.epubx-approx-badge {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  height: 20px;\n  padding: 0 7px;\n  border-radius: 6px;\n  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 24%, transparent);\n  color: var(--dsw-alias-label-primary);\n  font-size: 11px;\n  font-weight: 600;\n  white-space: nowrap;\n}\n\n.epubx-hit-chapter {\n  min-width: 0;\n  color: var(--dsw-alias-label-primary);\n  font-weight: 600;\n  overflow-wrap: anywhere;\n}\n\n.epubx-hit-pos {\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 11px;\n  white-space: nowrap;\n}\n\n.epubx-hit-term {\n  min-width: 0;\n  max-width: 100%;\n  margin-left: auto;\n  overflow: hidden;\n  color: var(--dsw-alias-label-caption);\n  font-size: 11px;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.epubx-preview {\n  display: -webkit-box;\n  margin: 0;\n  overflow: hidden;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 1.75;\n  overflow-wrap: anywhere;\n  -webkit-box-orient: vertical;\n  -webkit-line-clamp: 4;\n}\n\n.epubx-preview-match {\n  padding: 1px 1px;\n  border-radius: 3px;\n  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 36%, transparent);\n  color: var(--dsw-alias-label-primary);\n  font-weight: 600;\n}\n\n.epubx-hit-foot {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  padding: 8px 12px 10px;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 2%, transparent);\n}\n\n.epubx-hit-foot-note {\n  flex: 1 1 150px;\n  min-width: 0;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 11px;\n  line-height: 17px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-analysis-state {\n  border-top: 1px solid var(--dsw-alias-border-l1);\n}\n\n.epubx-analysis-progress {\n  padding: 8px 12px 0;\n}\n\n.epubx-analysis-running,\n.epubx-analysis-done,\n.epubx-analysis-error {\n  padding: 9px 12px 10px;\n  font-size: 12px;\n  line-height: 19px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-analysis-running {\n  color: var(--dsw-alias-label-secondary);\n}\n\n.epubx-analysis-done {\n  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 7%, transparent);\n  color: var(--dsw-alias-label-primary);\n}\n\n.epubx-analysis-error {\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, transparent);\n  color: var(--dsw-alias-label-primary);\n}\n\n/* ── Background analysis queue ───────────────────────────────────────────── */\n.epubx-analysis-queue {\n  display: flex;\n  flex-direction: column;\n  gap: 7px;\n  padding: 10px 11px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 12px;\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 3%, var(--dsw-alias-bg-layer-1));\n}\n\n.epubx-analysis-queue-head {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.epubx-analysis-queue-title {\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  line-height: 17px;\n  font-weight: 600;\n  letter-spacing: 0.02em;\n}\n\n.epubx-analysis-queue-count {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  min-width: 18px;\n  height: 17px;\n  padding: 0 5px;\n  border-radius: 999px;\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  line-height: 17px;\n  font-weight: 600;\n}\n\n.epubx-analysis-queue-item {\n  display: flex;\n  flex-direction: column;\n  gap: 5px;\n  padding: 8px 9px;\n  border-radius: 9px;\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 3%, transparent);\n  color: var(--dsw-alias-label-primary);\n  font-size: 12px;\n  line-height: 18px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-analysis-queue-done {\n  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 7%, transparent);\n}\n\n.epubx-analysis-queue-error {\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, transparent);\n}\n\n.epubx-analysis-queue-line {\n  display: flex;\n  align-items: flex-start;\n  gap: 5px;\n  min-width: 0;\n}\n\n.epubx-analysis-queue-line > svg {\n  flex: none;\n  margin-top: 2px;\n}\n\n.epubx-analysis-queue-text {\n  min-width: 0;\n  overflow-wrap: anywhere;\n}\n\n.epubx-analysis-queue-actions {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n}\n\n.epubx-analysis-queue-progress {\n  padding: 0;\n}\n\n.epubx-analysis-queue-progress .epubx-progress {\n  height: 4px;\n}\n\n/* ── Analyzed profiles ───────────────────────────────────────────────────── */\n.epubx-profile-book {\n  display: flex;\n  align-items: flex-start;\n  gap: 10px;\n  padding: 11px 12px;\n  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, var(--dsw-alias-border-l1));\n  border-radius: 12px;\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 6%, var(--dsw-alias-bg-layer-1));\n}\n\n.epubx-profile-book-icon {\n  display: flex;\n  flex: none;\n  align-items: center;\n  justify-content: center;\n  width: 30px;\n  height: 30px;\n  border-radius: 9px;\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);\n  color: var(--dsw-alias-brand-primary);\n}\n\n.epubx-profile-book-main {\n  display: flex;\n  flex: 1 1 auto;\n  flex-direction: column;\n  gap: 3px;\n  min-width: 0;\n}\n\n.epubx-profile-book-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.epubx-profile-book-label {\n  min-width: 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  line-height: 16px;\n  font-weight: 600;\n  letter-spacing: 0.02em;\n}\n\n.epubx-profile-book-count {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  min-height: 20px;\n  padding: 0 7px;\n  border-radius: 999px;\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  line-height: 18px;\n  font-weight: 600;\n  white-space: nowrap;\n}\n\n.epubx-profile-book-title {\n  margin: 0;\n  color: var(--dsw-alias-label-primary);\n  font-size: 14px;\n  line-height: 21px;\n  font-weight: 700;\n  overflow-wrap: anywhere;\n}\n\n.epubx-profiles {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n}\n\n.epubx-profile {\n  overflow: hidden;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 12px;\n  background: var(--dsw-alias-bg-layer-1);\n}\n\n.epubx-profile-head {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 12px 12px 11px;\n}\n\n.epubx-profile-name-btn {\n  align-self: flex-start;\n  max-width: 100%;\n  padding: 0;\n  border: 0;\n  border-radius: 4px;\n  background: transparent;\n  color: var(--dsw-alias-label-primary);\n  font-size: 15px;\n  line-height: 22px;\n  font-weight: 600;\n  text-align: left;\n  overflow-wrap: anywhere;\n  cursor: pointer;\n}\n\n.epubx-profile-name-btn:hover {\n  text-decoration: underline;\n  text-underline-offset: 3px;\n}\n\n.epubx-alias-row {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n}\n\n.epubx-alias-caption {\n  color: var(--dsw-alias-label-caption);\n  font-size: 11px;\n  line-height: 18px;\n  white-space: nowrap;\n}\n\n.epubx-chip-btn {\n  display: inline-flex;\n  align-items: center;\n  min-height: 24px;\n  max-width: 100%;\n  padding: 0 8px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 999px;\n  background: var(--dsw-alias-bg-base);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n  white-space: nowrap;\n  cursor: pointer;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.epubx-chip-btn:hover {\n  border-color: var(--dsw-alias-border-l2);\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, var(--dsw-alias-bg-base));\n  color: var(--dsw-alias-label-primary);\n}\n\n.epubx-profile-identity {\n  display: -webkit-box;\n  margin: 0;\n  overflow: hidden;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 20px;\n  overflow-wrap: anywhere;\n  -webkit-box-orient: vertical;\n  -webkit-line-clamp: 2;\n}\n\n.epubx-profile-actions {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px 8px;\n  margin-top: 1px;\n}\n\n.epubx-profile-body {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  padding: 12px;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 1.5%, transparent);\n}\n\n.epubx-field {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  min-width: 0;\n}\n\n.epubx-field-label {\n  margin: 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n  font-weight: 600;\n}\n\n.epubx-field-text {\n  margin: 0;\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 21px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-field-none {\n  margin: 0;\n  color: var(--dsw-alias-label-caption);\n  font-size: 12px;\n  line-height: 18px;\n  font-style: italic;\n  overflow-wrap: anywhere;\n}\n\n.epubx-evidence {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  margin: 6px 0 0;\n  padding: 6px 0 0 10px;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n  list-style: none;\n}\n\n.epubx-evidence li {\n  position: relative;\n  padding-left: 10px;\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 12px;\n  line-height: 19px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-evidence li::before {\n  content: '“';\n  position: absolute;\n  left: 0;\n  color: var(--dsw-alias-label-caption);\n}\n\n.epubx-rel-list {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 0;\n  margin: 0;\n  list-style: none;\n}\n\n.epubx-rel-item {\n  min-width: 0;\n}\n\n.epubx-rel-line {\n  margin: 0;\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 21px;\n  overflow-wrap: anywhere;\n}\n\n.epubx-rel-target {\n  font-weight: 600;\n}\n\n.epubx-analysis-meta {\n  margin: 0;\n  color: var(--dsw-alias-label-caption);\n  font-size: 11px;\n  line-height: 17px;\n  overflow-wrap: anywhere;\n}\n\n/* ── In-page reader ──────────────────────────────────────────────────────── */\n.epubx-reader {\n  display: flex;\n  flex-direction: column;\n  min-width: 0;\n  min-height: 0;\n  background: var(--dsw-alias-bg-base);\n}\n\n.epubx-reader-toolbar {\n  flex: none;\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px 12px;\n  min-height: 52px;\n  padding: 10px clamp(16px, 3vw, 28px);\n  border-bottom: 1px solid var(--dsw-alias-border-l1);\n  background: var(--dsw-alias-bg-base);\n}\n\n.epubx-reader-heading {\n  display: flex;\n  flex: 1 1 180px;\n  flex-direction: column;\n  gap: 1px;\n  min-width: 0;\n}\n\n.epubx-reader-book {\n  overflow: hidden;\n  color: var(--dsw-alias-label-caption);\n  font-size: 11px;\n  line-height: 16px;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.epubx-reader-chapter-label {\n  overflow: hidden;\n  color: var(--dsw-alias-label-primary);\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 600;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.epubx-reader-controls {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n}\n\n.epubx-chapter-select {\n  height: 28px;\n  max-width: 190px;\n  min-width: 0;\n  padding: 0 6px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: 7px;\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.epubx-reader-scroll {\n  position: relative;\n  flex: 1 1 auto;\n  min-height: 0;\n  overflow-y: auto;\n  padding: clamp(22px, 4vw, 44px) clamp(18px, 5vw, 56px) 72px;\n  scrollbar-gutter: stable;\n}\n\n.epubx-reader-body {\n  max-width: 680px;\n  margin: 0 auto;\n}\n\n.epubx-reader-title {\n  margin: 0 0 6px;\n  color: var(--dsw-alias-label-primary);\n  font-size: 22px;\n  line-height: 32px;\n  font-weight: 600;\n  overflow-wrap: anywhere;\n}\n\n.epubx-reader-sub {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 4px 12px;\n  margin: 0 0 24px;\n  color: var(--dsw-alias-label-caption);\n  font-size: 12px;\n  line-height: 18px;\n}\n\n.epubx-reader-text {\n  margin: 0;\n  color: var(--dsw-alias-label-primary);\n  font-family: inherit;\n  font-size: 16px;\n  line-height: 2;\n  letter-spacing: 0.01em;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n  tab-size: 2;\n}\n\n.epubx-hl {\n  padding: 2px 1px;\n  border-radius: 3px;\n  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 42%, transparent);\n  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-warn-primary) 22%, transparent);\n  color: var(--dsw-alias-label-primary);\n  scroll-margin-block: 120px;\n}\n\n.epubx-reader-loading {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  padding: clamp(22px, 4vw, 44px) clamp(18px, 5vw, 56px);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 20px;\n}\n\n.epubx-reader-error {\n  margin: clamp(20px, 4vw, 36px) auto;\n  max-width: 520px;\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 10px;\n  padding: 18px;\n  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 34%, var(--dsw-alias-border-l1));\n  border-radius: 12px;\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 6%, var(--dsw-alias-bg-layer-1));\n}\n\n.epubx-reader-error .epubx-center-title {\n  font-size: 14px;\n}\n\n.epubx-reader-empty {\n  display: flex;\n  flex: 1 1 auto;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  gap: 8px;\n  padding: 32px;\n  color: var(--dsw-alias-label-secondary);\n  text-align: center;\n}\n\n.epubx-reader-empty-icon {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  width: 54px;\n  height: 54px;\n  margin-bottom: 4px;\n  border-radius: 16px;\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.epubx-reader-empty-title {\n  margin: 0;\n  color: var(--dsw-alias-label-primary);\n  font-size: 15px;\n  line-height: 22px;\n  font-weight: 600;\n}\n\n.epubx-reader-empty-desc {\n  max-width: 380px;\n  margin: 0;\n  font-size: 13px;\n  line-height: 20px;\n}\n\n/* ── Narrow layouts ──────────────────────────────────────────────────────── */\n@media (max-width: 980px) {\n  .epubx-rootpill {\n    max-width: 100%;\n  }\n\n  .epubx-workspace {\n    display: flex;\n    flex-direction: column;\n    overflow-y: auto;\n  }\n\n  .epubx-side {\n    flex: none;\n    overflow: visible;\n    border-right: 0;\n    border-bottom: 1px solid var(--dsw-alias-border-l1);\n    padding-bottom: 22px;\n  }\n\n  .epubx-splitter {\n    display: none;\n  }\n\n  .epubx-reader {\n    flex: none;\n    min-height: 420px;\n  }\n\n  .epubx-reader-scroll {\n    overflow: visible;\n  }\n}\n\n@media (max-width: 560px) {\n  .epubx-header {\n    padding-right: 16px;\n    padding-left: 16px;\n  }\n\n  [data-platform='darwin'] .epubx-header {\n    padding-top: calc(20px + var(--dsh-frame-top-clearance, 0px));\n  }\n\n  .epubx-header-actions {\n    flex: 1 1 100%;\n    justify-content: flex-start;\n  }\n\n  .epubx-rootpill {\n    flex: 1 1 100%;\n    max-width: 100%;\n  }\n\n  .epubx-setup-card {\n    padding: 20px;\n  }\n\n  .epubx-search-submit {\n    padding: 0 12px;\n  }\n\n  .epubx-reader-scroll {\n    padding-right: 18px;\n    padding-left: 18px;\n  }\n}\n"

const DICT_ZH = {
  'nav.label': 'EPUB 人物检索',
  'page.title': 'EPUB 人物检索',
  'page.badge': '本地索引',
  'page.subtitle': '展示分组不改书库目录 · 检索只查本地索引 · 仅点击“AI 分析”时调用模型',
  'boot.loading': '正在读取本地书库…',
  'boot.errorTitle': '无法读取本地书库',
  'boot.retry': '重试',
  'progress.boot': '正在读取本地书库',
  'progress.import': '正在导入 EPUB 并建立本地索引',
  'progress.rebuild': '正在从章节文本重建本地索引',
  'progress.search': '正在检索本地索引',
  'progress.analyze': '正在分析原文并整理人物档案',
  'progress.reader': '正在读取章节',
  'progress.profiles': '正在读取人物档案',
  'progress.book': '正在打开书籍',
  'progress.settings': '正在准备书库目录',
  'common.chooseFolder': '选择文件夹…',
  'common.cancel': '取消',
  'setup.title': '设置书库根目录',
  'setup.desc': '书库根目录下每本书占一个独立文件夹，内含原始 EPUB、书目与章节文本、可重建的本地索引和该书的人物档案；整夹可以移动或备份。',
  'setup.pathLabel': '书库根目录',
  'setup.placeholder': '输入绝对路径，例如 ~/Documents/DSH EPUB 书库',
  'setup.hint': '目录不存在时会自动创建；也可以输入 ~ 表示主目录。',
  'setup.save': '保存并进入书库',
  'setup.saving': '正在准备书库…',
  'setup.saved': '书库根目录已保存。',
  'setup.pickerUnavailable': '当前环境没有可用的文件夹选择器，请直接输入路径。',
  'setup.pickerFailed': '文件夹选择器未能返回目录，请直接输入路径。',
  'settings.title': '书库设置',
  'settings.save': '保存书库目录',
  'settings.saving': '正在保存…',
  'header.library': '书库',
  'header.changeLibrary': '书库设置',
  'header.import': '导入 EPUB',
  'header.importing': '正在导入 EPUB…',
  'banner.dismiss': '关闭提示',
  'warning.rootUnavailable': '书库根目录不存在或无法访问，请重新选择或保存一个可写的文件夹。',
  'warning.rootReadonly': '书库根目录当前不可写，已有索引仍可检索，但导入或重建索引可能失败。',
  'warning.unrecognizedFolders': '书库中有 {count} 个文件夹缺少有效的 book.json，未作为书籍载入，也没有被改动。',
  'import.invalidType': '请选择 .epub 文件。',
  'import.tooLarge': 'EPUB 文件超过 300 MB 上限。',
  'import.success': '已导入《{title}》：{chapters} 个目录单元，约 {chars} 字，本地索引已建立。',
  'import.duplicate': '《{title}》已在书库中（按 EPUB 内容去重），未重复导入。',
  'books.label': '书籍',
  'books.selectLabel': '选择一本书',
  'books.emptyTitle': '书库里还没有书',
  'books.emptyDesc': '点击右上角“导入 EPUB”。每本书会保存为独立文件夹，可整夹移动或备份。',
  'books.unknownAuthor': '作者未注明',
  'books.stats': '{chapters} 个目录单元 · 约 {chars} 字',
  'books.indexReady': '本地索引已就绪',
  'books.indexReadyAt': '本地索引已就绪 · {time}',
  'books.indexMissing': '本地索引缺失',
  'books.indexMissingHint': '索引文件缺失或不可用，请点击“重建索引”。',
  'books.rebuild': '重建索引',
  'books.rebuilding': '正在重建索引…',
  'books.rebuildSuccess': '已从章节文本重建本地索引（{chapters} 个目录单元，约 {chars} 字）。',
  'books.folderNote': '每本书一个文件夹，可整夹移动或备份。',
  'groups.viewAria': '书籍选择视图',
  'groups.viewFlat': '列表',
  'groups.viewGrouped': '分类文件夹',
  'groups.new': '新建分类',
  'groups.create': '创建',
  'groups.save': '保存',
  'groups.saving': '保存中…',
  'groups.namePlaceholder': '分类名称，例如：悬疑推理',
  'groups.createAria': '新分类的名称',
  'groups.renameAria': '分类名称',
  'groups.rename': '重命名分类',
  'groups.renameNamed': '重命名分类“{name}”',
  'groups.delete': '删除分类',
  'groups.deleteNamed': '删除分类“{name}”',
  'groups.deleteTitle': '确认删除分类',
  'groups.deleteConfirm': '删除分类“{name}”？书不会被删除，只会回到“未分组”。',
  'groups.expand': '展开分类',
  'groups.collapse': '收起分类',
  'groups.ungrouped': '未分组',
  'groups.empty': '还没有分类。新建一个分类，再选中书籍，点分类标题旁的“放入此分类”。',
  'groups.emptyGroup': '这个分类还没有书。先选中一本书，再点这个分类标题旁的“放入此分类”。',
  'groups.emptyUngrouped': '所有书都已经放进分类了。',
  'groups.assignLabel': '所属分类',
  'groups.putHere': '放入此分类',
  'groups.putHereTitle': '把当前选中的《{title}》放入分类“{name}”',
  'groups.moveOut': '移回未分组',
  'groups.moveOutTitle': '把当前选中的《{title}》移回“未分组”',
  'groups.current': '当前',
  'groups.shelfAria': '分类：{name}，{count} 本书',
  'groups.displayNote': '分类只用于这里的展示和选书，不会移动、重命名或改动书库文件夹。',
  'tabs.ariaLabel': '人物检索、已分析人物与原文定位',
  'tab.search': '人物检索',
  'tab.profiles': '已分析人物',
  'tab.locate': '原文定位',
  'locate.description': '粘贴书中的原文段落，或输入关键词、人名，定位它们在书里的章节和位置。只查询本地索引，不调用 AI。',
  'locate.inputLabel': '原文或关键词',
  'locate.placeholder': '粘贴原文段落，或输入关键词，例如：灯塔',
  'locate.button': '定位',
  'locate.hintTitle': '从原文回到书里',
  'locate.hintDesc': '粘贴书中原文，可以找到完全一致或最接近的段落；输入关键词，可以查找相关片段。点击结果会在右侧阅读区定位并高亮，不调用 AI。',
  'locate.searching': '正在本地索引中定位原文…',
  'locate.noHitsTitle': '没有找到与这段文字匹配的原文',
  'locate.noHitsDesc': '可以尝试缩短段落、只保留最有辨识度的连续几句，或换一个关键词。不会把原文发给 AI。',
  'locate.summaryKeyword': '“{query}”共找到 {total} 处关键词命中 · 返回前 {shown} 处',
  'locate.summaryPassage': '已按原文定位到 {total} 处 · 返回前 {shown} 处',
  'locate.summaryApprox': '没有找到完全一致的原文；已按句子片段近似定位到 {total} 处最接近的片段（最高匹配度约 {coverage}%）',
  'locate.openAria': '在阅读区定位并高亮目录单元 {chapter} 第 {char} 字的原文',
  'locate.coverage': '近似 {percent}%',
  'layout.resizeAria': '调整左侧检索面板与右侧阅读区的宽度',
  'layout.resizeTitle': '拖动调整宽度；聚焦后可用左右方向键微调；双击恢复默认',
  'tool.title': 'EPUB 本地检索',
  'tool.searching': '查询本地索引',
  'tool.running': '正在查询本地索引…',
  'tool.runningQuery': '正在本地索引中查询“{query}”…',
  'tool.runningKeywords': '正在本地索引中检索关键词“{keywords}”…',
  'tool.summary': '《{title}》 · {mode} · “{query}” · {shown}/{total} 条命中',
  'tool.summaryKeywords': '《{title}》 · {mode} · 关键词“{keywords}” · {shown}/{total} 条候选',
  'tool.hitQuery': '查询“{query}”',
  'tool.keywordsInline': '关键词：{keywords}',
  'tool.charAt': '本单元第 {char} 字',
  'tool.hitCount': '命中 {shown}/{total}',
  'tool.limitNote': '阅读进度：仅检索到目录单元 {chapter}',
  'tool.limitNoteLabel': '阅读进度：仅检索到{label}',
  'tool.scopeClipped': '部分范围已按阅读进度截断',
  'tool.profileMatches': '另有 {count} 份人物档案匹配',
  'tool.modeCharacter': '人物出场',
  'tool.modeLocate': '原文定位',
  'tool.modeApprox': '近似定位',
  'tool.modeKeywords': '关键词候选',
  'tool.open': '在插件中打开并定位',
  'tool.openTitle': '打开 EPUB 人物检索插件，并跳到这条查询的命中位置',
  'tool.noHits': '本地索引没有找到匹配，可以换一个称呼或关键词重试。',
  'tool.read.title': 'EPUB 上下文读取',
  'tool.read.searching': '读取原文',
  'tool.read.running': '正在读取原文上下文…',
  'tool.read.runningCursor': '正在按续读游标继续读取原文…',
  'tool.read.badge': '原文节选',
  'tool.read.badgeBypass': '已越过进度',
  'tool.read.unknownChapter': '未标注主章',
  'tool.read.budget': '读取 {returned} / {max} 字',
  'tool.read.returnedOnly': '读取 {returned} 字',
  'tool.read.maxOnly': '字数预算 {max} 字',
  'tool.read.rangeCaption': '读取范围（{count} 个目录单元）',
  'tool.read.rangeTitle': '章内字符偏移 {from}–{to}（0 起始，不含结尾）',
  'tool.read.hasMore': '还有后续：可用续读游标继续读取',
  'tool.read.reachedEnd': '本次读取计划已读到末尾',
  'tool.read.remaining': '后续还可读取约 {chars} 字',
  'tool.read.unreadBefore': '此前省略约 {chars} 字',
  'tool.read.progressBypassed': '已按你的授权越过阅读进度限制',
  'tool.read.limitNote': '阅读进度：仅到目录单元 {chapter}',
  'tool.read.limitNoteLabel': '阅读进度：仅到{label}',
  'tool.read.clipped': '邻章范围已按阅读进度截断',
  'tool.read.anchor': '锚点：章内字符偏移 {from}–{to}（0 起始，不含结尾）',
  'tool.read.notExpanded': '原文节选已交给模型；卡片不展开正文',
  'tool.read.noMeta': '已返回原文上下文，但这次结果没有可展示的摘要。',
  'error.queryEmpty': '检索内容需要包含文字或数字。',
  'error.queryTooLong': '原文片段过长，请控制在 12000 个字符以内。',
  'error.chapterInvalid': '阅读进度需要是从 1 开始的目录单元序号（整数）。',
  'error.chapterNotFound': '当前书籍里没有匹配这个章节提示的目录单元。',
  'error.chapterAmbiguous': '这个章节提示匹配多个目录单元，请改用目录单元序号。',
  'error.chapterOutOfRange': '阅读进度超过这本书的目录单元总数。',
  'error.noActiveBook': '还没有设置聊天当前书籍，请先在插件里设为当前聊天书。',
  'error.noBooks': '书库中还没有导入 EPUB。',
  'error.contextRangeInvalid': '读取范围无效，请检查起止字符位置。',
  'search.label': '检索人物',
  'search.placeholder': '输入人名、简称或别名，例如：哈利',
  'search.button': '检索',
  'search.searching': '正在检索本地索引…',
  'search.localOnly': '只查询本地索引，不调用 AI',
  'search.hintTitle': '从书中找人',
  'search.hintDesc': '输入姓名、简称或别名后检索。结果按阅读顺序显示首次出现和前 10 次命中；检索只读本地索引，不会调用模型。',
  'search.noHitsTitle': '没有找到“{query}”',
  'search.noHitsDesc': '本地索引中没有匹配项。可以换一个称呼，或确认是否选对了书。',
  'search.summaryWithLimit': '“{query}”共找到 {total} 次命中 · 按阅读顺序显示前 {limit} 次',
  'search.summaryAll': '“{query}”共找到 {total} 次命中 · 按阅读顺序全部显示',
  'search.matchedOne': '已匹配已分析人物“{name}”，同时用其姓名与别名检索本地索引。',
  'search.matchedMany': '已匹配 {count} 位已分析人物：{names}；同时用其姓名与别名检索本地索引。',
  'chapter.unitLabel': '目录单元 {number} · {title}',
  'chapter.unitOnly': '目录单元 {number}',
  'chapter.untitled': '无标题',
  'chapter.printedNumber': '第{n}章',
  'chapter.quotedTitle': '「{title}」',
  'hit.chapter': '目录单元 {number}',
  'hit.chapterWithTitle': '目录单元 {number} · {title}',
  'hit.position': '本单元第 {char} 字 · 全书第 {global} 字',
  'hit.alias': '匹配称谓：{term}',
  'hit.openAria': '在阅读区定位并高亮目录单元 {number} 第 {char} 字的命中',
  'hit.first': '首次出现',
  'ai.analyze': 'AI 分析',
  'ai.analyzing': '正在分析原文…',
  'ai.reanalyze': '重新 AI 分析',
  'ai.runningHint': '模型正在阅读原文证据并整理人物档案……仅本次点击会调用一次模型；可以继续检索其他人物，分析会在后台继续。',
  'ai.costHint': '仅点击时调用一次默认模型，整理姓名、别名、身份、外貌、衣着、性格与关系。',
  'ai.profileFoundNote': '已建档：{name}',
  'ai.viewProfile': '查看档案',
  'ai.analyzeTitle': '仅在点击时调用一次 DSH 当前默认模型来分析这本书。',
  'ai.reanalyzeTitle': '将再次调用模型并更新该人物档案。',
  'ai.successFull': '已保存人物档案：{name} · {provider} / {model} · 依据全书正文',
  'ai.successExcerpts': '已保存人物档案：{name} · {provider} / {model} · 依据 {count} 段原文节选（{chars} 字 / 全书 {bookChars} 字）',
  'ai.failedPrefix': 'AI 分析失败：{message}',
  'ai.backgroundTitle': '后台分析',
  'ai.backgroundRunning': '正在后台分析「{query}」…',
  'ai.backgroundRunningBook': '《{book}》正在后台分析「{query}」…',
  'ai.backgroundDone': '「{query}」的人物档案已保存',
  'ai.backgroundDoneBook': '《{book}》「{query}」的人物档案已保存',
  'ai.backgroundFailed': '「{query}」分析失败：{message}',
  'ai.backgroundFailedBook': '《{book}》「{query}」分析失败：{message}',
  'ai.backgroundDismiss': '关闭提示',
  'profiles.title': '已分析人物',
  'profiles.description': '这里只列出并搜索当前所选书籍的已保存人物档案，按书名单独归类，不会混入其他书的人物；输入姓名、别名或其中一两个字即可筛选，不调用 AI。',
  'profiles.bookGroupLabel': '人物档案 · 按书名归类',
  'profiles.bookGroupAria': '《{title}》的人物档案',
  'profiles.bookCount': '{count} 位已分析人物',
  'profiles.filterSummary': '搜索“{query}”：匹配到 {count} 位已分析人物（共 {total} 位，匹配姓名、别名与档案内容）',
  'profiles.noMatchesTitle': '没有找到匹配“{query}”的已分析人物',
  'profiles.noMatchesDesc': '当前只搜索了这本书的已保存档案，姓名、别名和档案内容都没有匹配项。可以只输入一个字或两个字再试，或清空搜索查看这本书的全部人物；其他书的人物不会混入。',
  'profiles.searchLabel': '搜索已分析人物档案',
  'profiles.searchPlaceholder': '输入姓名、别名或其中一两个字，例如：哈',
  'profiles.searchButton': '搜索',
  'profiles.emptyTitle': '还没有已分析人物',
  'profiles.emptyDesc': '先在“人物检索”中找到人物，再点击首次出场旁的“AI 分析”。分析结果会保存在这本书的文件夹里。',
  'profiles.emptyTitleForBook': '《{title}》还没有已分析人物',
  'profiles.emptyDescForBook': '先在“人物检索”里找到《{title}》中的人物，再点击首次出场旁的“AI 分析”。分析结果会保存在这本书名下的档案里，不会归到其他书。',
  'profiles.loading': '正在读取这本书的人物档案…',
  'profiles.aliasCaption': '简称 / 别名',
  'profiles.noAliases': '暂无简称或别名',
  'profiles.searchNameButton': '在人物检索中查原文',
  'profiles.searchNameAria': '到人物检索中用“{name}”查原文出场',
  'profiles.searchAliasAria': '在已分析人物中按别名“{alias}”筛选',
  'profiles.filterNameAria': '在已分析人物中按姓名“{name}”筛选',
  'profiles.detailsShow': '展开档案',
  'profiles.detailsHide': '收起档案',
  'profiles.warnings': '有 {count} 个档案文件无法读取，已跳过。',
  'context.title': '聊天阅读记忆',
  'context.ariaLabel': '聊天当前书籍与阅读进度',
  'context.limitedBadge': '仅到目录单元 {chapter}',
  'context.limitedBadgeLabel': '仅到{label}',
  'context.fullBadge': '可查全书',
  'context.unsetBadge': '未设置',
  'context.unsetDesc': '还没有设置聊天当前书籍。多本书时，请先在下方选择一本书并设为当前书。',
  'context.progressLimited': '已读到目录单元 {chapter} / {total} · 聊天原文检索只返回目录单元 1–{chapter}，之后的内容不会返回',
  'context.progressLimitedLabel': '已读到{label}（共 {total} 个目录单元）· 聊天原文检索只返回目录单元 1–{chapter}，之后的内容不会返回',
  'context.progressFull': '共 {total} 个目录单元 · 尚未设置阅读进度，聊天可查全书原文与人物档案',
  'context.currentBookButton': '已设为当前聊天书',
  'context.setBookButton': '设为当前聊天书',
  'context.setBookTitle': '记住：以后聊天默认查这本书，直到再次切换',
  'context.alreadyCurrentTitle': '已是聊天当前书籍，并已保存在本机',
  'context.profilesAlways': '人物档案不受进度限制',
  'context.progressLabel': '更新进度：读到目录单元',
  'context.progressInputAria': '聊天阅读进度：当前读到第几个目录单元（从 1 开始的整数）',
  'context.progressHint': '填目录单元序号（从 1 开始的整数，对应左侧章节目录的顺序），不是书上印刷的章节号。',
  'context.ofChapters': '/ {total} 个目录单元',
  'context.saveProgress': '保存进度',
  'context.clearProgress': '清除进度限制',
  'context.bookSaved': '已记住聊天当前书籍：《{title}》。之后聊天默认查这本书。',
  'context.bookSavedWithProgress': '已记住聊天当前书籍：《{title}》，并恢复已保存的进度到目录单元 {chapter}。',
  'context.bookSavedWithProgressLabel': '已记住聊天当前书籍：《{title}》，并恢复已保存的进度：{label}。',
  'context.progressSaved': '已记住阅读进度：《{title}》读到目录单元 {chapter}。聊天只返回该单元及之前的原文，人物档案不受影响。',
  'context.progressSavedLabel': '已记住阅读进度：《{title}》读到{label}。聊天只返回该单元及之前的原文，人物档案不受影响。',
  'context.progressCleared': '已清除《{title}》的阅读进度限制，聊天可检索全书原文。',
  'context.progressClearedGeneric': '已清除阅读进度限制。',
  'field.identity': '身份',
  'field.appearance': '外貌',
  'field.clothing': '衣着',
  'field.personality': '性格',
  'field.relationships': '关系',
  'field.none': '原文未明确提及',
  'relationship.line': '与{target}：{relation}',
  'profile.meta': '由 {provider} / {model} 分析于 {time}',
  'profile.scopeFull': '依据：全书正文（{chars} 字），所有引文均已与原文核对',
  'profile.scopeExcerpts': '依据：{count} 段原文节选（{chars} 字 / 全书 {bookChars} 字），所有引文均已与原文核对',
  'reader.ariaLabel': '页内阅读区',
  'reader.emptyTitle': '在页内阅读',
  'reader.emptyDesc': '导入并选择一本书后，章节会显示在这里。点击检索命中可跳到对应章节并高亮。',
  'reader.loading': '正在读取章节…',
  'reader.loadingBook': '正在打开书籍…',
  'reader.errorTitle': '无法读取这一章',
  'reader.bookErrorTitle': '无法打开这本书',
  'reader.chapterSelectAria': '选择章节',
  'reader.chapterN': '目录单元 {n}',
  'reader.position': '目录单元 {current} / {total}',
  'reader.prev': '上一章',
  'reader.next': '下一章',
  'reader.located': '已高亮定位：第 {char} 字',
  'error.network': '无法连接本地 DSH 服务，请确认页面仍在运行后重试。',
  'error.generic': '操作没有完成，请重试。',
  'error.aborted': '操作已取消。',
  'error.rootRequired': '请输入书库根目录路径。',
  'error.rootNotAbsolute': '请输入绝对路径（可以使用 ~ 表示主目录）。',
  'error.rootTooBroad': '不能把整个磁盘根目录作为书库，请选择或新建一个专用文件夹。',
  'error.rootNotDirectory': '该路径不是文件夹，请重新选择。',
  'error.rootMissing': '书库根目录不存在，请重新选择或保存书库设置。',
  'error.rootWritable': '无法创建或写入这个书库目录，请检查路径和访问权限。',
  'error.indexMissing': '本地索引缺失，请点击“重建索引”。',
  'error.indexCorrupt': '本地索引损坏或与章节文本不一致，请点击“重建索引”。',
  'error.chapterMissing': '章节文本缺失，无法打开或生成预览。',
  'error.bookNotFound': '未找到这本书，可能已从书库移走。',
  'error.importTooLarge': 'EPUB 文件超过 300 MB 上限。',
  'error.modelNotConfigured': '没有可用的默认模型。请先在 DSH 设置中选择默认模型并配置凭据，然后再点击“AI 分析”。',
  'error.modelUnavailable': '当前环境没有可用的模型服务，无法进行 AI 分析。',
  'error.aiParseFailed': '模型返回的内容不是有效的人物档案 JSON，本次未保存。请重试。',
  'error.aiNoEvidence': '模型返回的内容没有通过原文核对，未保存任何无依据的信息。可以重试，或改用更完整的人名后再分析。',
  'error.aiEmpty': '模型没有返回可用的档案内容，本次未保存。请重试。',
  'error.aiNoOccurrences': '在这本书中没有找到该称呼的出现位置，无法基于原文分析。',
  'error.aiAborted': 'AI 分析已取消。',
  'error.analysisJobLost': '分析任务已中断（DSH 可能已重启或插件已重载），请重新点击“AI 分析”。',
  'error.queryRequired': '请输入人名、简称或别名。',
  'error.pickerUnavailable': '当前环境没有可用的文件夹选择器，请直接输入路径。',
  'error.epubInvalid': '不是有效的 EPUB 文件，未能读取书目或正文。',
  'error.epubNoText': '未能从这本 EPUB 中提取到可读正文（可能是纯图片、加密或格式不受支持）。',
  'error.epubEncrypted': '该 EPUB 受 DRM 或加密保护，无法读取正文。',
  'error.bookCorrupt': '这本书的本地记录损坏，无法打开。',
  'error.groupNameRequired': '请输入分类名称。',
  'error.groupNameTooLong': '分类名称不能超过 40 个字符。',
  'error.groupNameDuplicate': '已经有同名分类，请换一个名称。',
  'error.groupNameInvalid': '分类名称不能包含控制字符。',
  'error.groupBookDuplicate': '同一本书只能放在一个分类里。',
  'error.groupIdInvalid': '分类标识无效或重复，请刷新页面后重试。',
  'error.groupViewInvalid': '书籍视图设置无效。',
  'error.bookGroupsInvalid': '分类数据格式无效，请重试。',
  'error.bookGroupsLimit': '最多可以创建 100 个分类。',
}

const DICT_EN = {
  'nav.label': 'EPUB character search',
  'page.title': 'EPUB character search',
  'page.badge': 'Local index',
  'page.subtitle': 'Display groups never change library folders · Search reads only the local index · The model runs only when you click AI analysis',
  'boot.loading': 'Reading the local library…',
  'boot.errorTitle': 'Could not read the local library',
  'boot.retry': 'Retry',
  'progress.boot': 'Reading the local library',
  'progress.import': 'Importing the EPUB and building the local index',
  'progress.rebuild': 'Rebuilding the local index from chapter text',
  'progress.search': 'Searching the local index',
  'progress.analyze': 'Reading the source evidence and organizing the character profile',
  'progress.reader': 'Loading the chapter',
  'progress.profiles': 'Loading character profiles',
  'progress.book': 'Opening the book',
  'progress.settings': 'Preparing the library folder',
  'common.chooseFolder': 'Choose folder…',
  'common.cancel': 'Cancel',
  'setup.title': 'Set the library root folder',
  'setup.desc': 'Each book gets one self-contained folder under the library root: the original EPUB, bibliography and chapter text, a rebuildable local index, and that book’s character profiles. A whole folder can be moved or backed up.',
  'setup.pathLabel': 'Library root folder',
  'setup.placeholder': 'Enter an absolute path, e.g. ~/Documents/DSH EPUB Library',
  'setup.hint': 'The folder is created when it does not exist. You can start with ~ for your home folder.',
  'setup.save': 'Save and enter library',
  'setup.saving': 'Preparing the library…',
  'setup.saved': 'The library root folder was saved.',
  'setup.pickerUnavailable': 'No folder picker is available here. Type the path instead.',
  'setup.pickerFailed': 'The folder picker returned no folder. Type the path instead.',
  'settings.title': 'Library settings',
  'settings.save': 'Save library folder',
  'settings.saving': 'Saving…',
  'header.library': 'Library',
  'header.changeLibrary': 'Library settings',
  'header.import': 'Import EPUB',
  'header.importing': 'Importing EPUB…',
  'banner.dismiss': 'Dismiss notice',
  'warning.rootUnavailable': 'The library root folder is missing or unavailable. Choose and save a writable folder.',
  'warning.rootReadonly': 'The library root folder is not writable. Existing indexes can still be searched, but import or index rebuild may fail.',
  'warning.unrecognizedFolders': '{count} folder(s) in the library lack a valid book.json. They were not loaded as books and were not changed.',
  'import.invalidType': 'Choose an .epub file.',
  'import.tooLarge': 'The EPUB exceeds the 300 MB limit.',
  'import.success': 'Imported “{title}”: {chapters} unit(s), about {chars} characters; the local index is ready.',
  'import.duplicate': '“{title}” is already in the library (deduplicated by EPUB content), so nothing was imported again.',
  'books.label': 'Books',
  'books.selectLabel': 'Choose a book',
  'books.emptyTitle': 'The library has no books yet',
  'books.emptyDesc': 'Click “Import EPUB” in the top-right corner. Every book is stored as its own folder that can be moved or backed up whole.',
  'books.unknownAuthor': 'Author not stated',
  'books.stats': '{chapters} units · about {chars} characters',
  'books.indexReady': 'Local index ready',
  'books.indexReadyAt': 'Local index ready · {time}',
  'books.indexMissing': 'Local index missing',
  'books.indexMissingHint': 'The index file is missing or unusable. Click “Rebuild index”.',
  'books.rebuild': 'Rebuild index',
  'books.rebuilding': 'Rebuilding index…',
  'books.rebuildSuccess': 'Rebuilt the local index from chapter text ({chapters} units, about {chars} characters).',
  'books.folderNote': 'One folder per book; move or back up the whole folder.',
  'groups.viewAria': 'Book picker view',
  'groups.viewFlat': 'List',
  'groups.viewGrouped': 'Category folders',
  'groups.new': 'New category',
  'groups.create': 'Create',
  'groups.save': 'Save',
  'groups.saving': 'Saving…',
  'groups.namePlaceholder': 'Category name, e.g. Mystery',
  'groups.createAria': 'Name of the new category',
  'groups.renameAria': 'Category name',
  'groups.rename': 'Rename category',
  'groups.renameNamed': 'Rename category “{name}”',
  'groups.delete': 'Delete category',
  'groups.deleteNamed': 'Delete category “{name}”',
  'groups.deleteTitle': 'Confirm category deletion',
  'groups.deleteConfirm': 'Delete the category “{name}”? No book is deleted; its books return to “Ungrouped”.',
  'groups.expand': 'Expand category',
  'groups.collapse': 'Collapse category',
  'groups.ungrouped': 'Ungrouped',
  'groups.empty': 'No categories yet. Create one, then select a book and click “Put here” beside the category.',
  'groups.emptyGroup': 'This category is empty. Select a book, then click “Put here” beside this category.',
  'groups.emptyUngrouped': 'Every book is in a category.',
  'groups.assignLabel': 'Category',
  'groups.putHere': 'Put here',
  'groups.putHereTitle': 'Put the selected book “{title}” into the category “{name}”',
  'groups.moveOut': 'Move to Ungrouped',
  'groups.moveOutTitle': 'Move the selected book “{title}” back to “Ungrouped”',
  'groups.current': 'Current',
  'groups.shelfAria': 'Category: {name}, {count} book(s)',
  'groups.displayNote': 'Categories only change how books are shown and picked here. Library folders are not moved, renamed, or changed.',
  'tabs.ariaLabel': 'Character search, analyzed characters, and source locator',
  'tab.search': 'Character search',
  'tab.profiles': 'Analyzed characters',
  'tab.locate': 'Source locator',
  'locate.description': 'Paste a passage from the book, or enter a keyword or name, to locate its chapter and position. This reads only the local index and never calls AI.',
  'locate.inputLabel': 'Passage or keyword',
  'locate.placeholder': 'Paste a passage, or enter a keyword, e.g. lighthouse',
  'locate.button': 'Locate',
  'locate.hintTitle': 'Go from a quote back to the book',
  'locate.hintDesc': 'Paste original text to find the exact or closest passage, or enter keywords to find relevant fragments. Click a result to locate and highlight it in the reader; no AI call is made.',
  'locate.searching': 'Locating the text in the local index…',
  'locate.noHitsTitle': 'No matching source text was found',
  'locate.noHitsDesc': 'Try a shorter passage, keep only the most distinctive consecutive sentences, or use another keyword. The text is never sent to an AI model.',
  'locate.summaryKeyword': '{total} keyword match(es) for “{query}” · showing the first {shown}',
  'locate.summaryPassage': 'Located {total} source match(es) · showing the first {shown}',
  'locate.summaryApprox': 'No exact match was found; aligned sentence fragments to {total} closest passage(s) (best match about {coverage}%)',
  'locate.openAria': 'Locate and highlight character {char} of unit {chapter} in the source text',
  'locate.coverage': 'Close match {percent}%',
  'layout.resizeAria': 'Resize the search panel and the reader',
  'layout.resizeTitle': 'Drag to resize; use Left and Right arrow keys when focused; double-click to reset',
  'tool.title': 'EPUB local lookup',
  'tool.searching': 'searching local index',
  'tool.running': 'Searching the local index…',
  'tool.runningQuery': 'Looking up “{query}” in the local index…',
  'tool.runningKeywords': 'Searching the local index for keywords “{keywords}”…',
  'tool.summary': '“{title}” · {mode} · “{query}” · {shown}/{total} hit(s)',
  'tool.summaryKeywords': '“{title}” · {mode} · keywords “{keywords}” · {shown}/{total} candidate(s)',
  'tool.hitQuery': 'Query “{query}”',
  'tool.keywordsInline': 'Keywords: {keywords}',
  'tool.charAt': 'character {char} in unit',
  'tool.hitCount': '{shown}/{total} hit(s)',
  'tool.limitNote': 'Reading progress: searches only through unit {chapter}',
  'tool.limitNoteLabel': 'Reading progress: searches only through {label}',
  'tool.scopeClipped': 'Part of the range was clipped at the reading progress boundary',
  'tool.profileMatches': 'Plus {count} matching saved profile(s)',
  'tool.modeCharacter': 'Character appearances',
  'tool.modeLocate': 'Source locator',
  'tool.modeApprox': 'Close match',
  'tool.modeKeywords': 'Keyword candidates',
  'tool.open': 'Open and locate in plugin',
  'tool.openTitle': 'Open the EPUB character search plugin at this lookup result',
  'tool.noHits': 'The local index found no match. Try another name or keyword.',
  'tool.read.title': 'EPUB context read',
  'tool.read.searching': 'reading source',
  'tool.read.running': 'Reading the source context…',
  'tool.read.runningCursor': 'Continuing the source text from the reading cursor…',
  'tool.read.badge': 'Source excerpt',
  'tool.read.badgeBypass': 'Progress bypassed',
  'tool.read.unknownChapter': 'Primary unit not specified',
  'tool.read.budget': '{returned} / {max} characters read',
  'tool.read.returnedOnly': '{returned} characters read',
  'tool.read.maxOnly': 'Budget {max} characters',
  'tool.read.rangeCaption': 'Read range ({count} unit(s))',
  'tool.read.rangeTitle': 'character offsets within the unit {from}–{to} (0-based, end exclusive)',
  'tool.read.hasMore': 'More remains: continue with the reading cursor',
  'tool.read.reachedEnd': 'This reading plan has been read to its end',
  'tool.read.remaining': 'About {chars} more characters can be read afterward',
  'tool.read.unreadBefore': 'About {chars} earlier characters were skipped',
  'tool.read.progressBypassed': 'Reading progress was bypassed with your permission',
  'tool.read.limitNote': 'Reading progress: only through unit {chapter}',
  'tool.read.limitNoteLabel': 'Reading progress: only through {label}',
  'tool.read.clipped': 'Adjacent units were clipped at the reading progress boundary',
  'tool.read.anchor': 'Anchor: character offsets within the unit {from}–{to} (0-based, end exclusive)',
  'tool.read.notExpanded': 'The source excerpt was passed to the model; this card does not repeat the full text',
  'tool.read.noMeta': 'Source context was returned, but this result has no summary to display.',
  'error.queryEmpty': 'The search text must contain letters or numbers.',
  'error.queryTooLong': 'The passage is too long. Keep it within 12,000 characters.',
  'error.chapterInvalid': 'Reading progress must be a directory unit number (a whole number starting at 1).',
  'error.chapterNotFound': 'No directory unit in the current book matches that chapter hint.',
  'error.chapterAmbiguous': 'That chapter hint matches several directory units. Use the directory unit number instead.',
  'error.chapterOutOfRange': 'Reading progress is beyond the total number of directory units in this book.',
  'error.noActiveBook': 'No active chat book is set yet. Set one as the current chat book in the plugin first.',
  'error.noBooks': 'No EPUB has been imported into the library yet.',
  'error.contextRangeInvalid': 'The requested reading range is invalid. Check the start and end character positions.',
  'search.label': 'Search for a character',
  'search.placeholder': 'Enter a name, short name, or alias, e.g. Harry',
  'search.button': 'Search',
  'search.searching': 'Searching the local index…',
  'search.localOnly': 'Reads only the local index; no AI call',
  'search.hintTitle': 'Find someone in the book',
  'search.hintDesc': 'Enter a name, short name, or alias. Results show the first appearance and the first 10 matches in reading order. Searching only reads the local index and never calls a model.',
  'search.noHitsTitle': 'Nothing found for “{query}”',
  'search.noHitsDesc': 'The local index has no match. Try another name, or check that the right book is selected.',
  'search.summaryWithLimit': '“{query}” has {total} match(es) · showing the first {limit} in reading order',
  'search.summaryAll': '“{query}” has {total} match(es) · all shown in reading order',
  'search.matchedOne': 'Matched analyzed character “{name}”; searching the local index with that name and its aliases too.',
  'search.matchedMany': 'Matched {count} analyzed characters: {names}; searching the local index with their names and aliases too.',
  'chapter.unitLabel': 'Unit {number} · {title}',
  'chapter.unitOnly': 'Unit {number}',
  'chapter.untitled': 'Untitled',
  'chapter.printedNumber': 'Chapter {n}',
  'chapter.quotedTitle': '“{title}”',
  'hit.chapter': 'Unit {number}',
  'hit.chapterWithTitle': 'Unit {number} · {title}',
  'hit.position': 'Character {char} in unit · {global} in book',
  'hit.alias': 'Matched name: {term}',
  'hit.openAria': 'Locate and highlight character {char} of unit {number} in the reader',
  'hit.first': 'First appearance',
  'ai.analyze': 'AI analysis',
  'ai.analyzing': 'Analyzing source…',
  'ai.reanalyze': 'Run AI analysis again',
  'ai.runningHint': 'The model is reading source evidence and organizing the profile… Only this click makes a model call; you can keep searching other characters and the analysis continues in the background.',
  'ai.costHint': 'Only a click calls the default model once, to organize name, aliases, identity, appearance, clothing, personality, and relationships.',
  'ai.profileFoundNote': 'Profile saved: {name}',
  'ai.viewProfile': 'View profile',
  'ai.analyzeTitle': 'Calls the current DSH default model once, only on click, to analyze this book.',
  'ai.reanalyzeTitle': 'Calls the model again and updates this character’s profile.',
  'ai.successFull': 'Profile saved: {name} · {provider} / {model} · based on the full book text',
  'ai.successExcerpts': 'Profile saved: {name} · {provider} / {model} · based on {count} source excerpts ({chars} of {bookChars} characters)',
  'ai.failedPrefix': 'AI analysis failed: {message}',
  'ai.backgroundTitle': 'Background analysis',
  'ai.backgroundRunning': 'Analyzing “{query}” in the background…',
  'ai.backgroundRunningBook': 'Analyzing “{query}” in 《{book}》 in the background…',
  'ai.backgroundDone': 'Profile for “{query}” is saved',
  'ai.backgroundDoneBook': 'Profile for “{query}” in 《{book}》 is saved',
  'ai.backgroundFailed': 'Analysis of “{query}” failed: {message}',
  'ai.backgroundFailedBook': 'Analysis of “{query}” in 《{book}》 failed: {message}',
  'ai.backgroundDismiss': 'Dismiss',
  'profiles.title': 'Analyzed characters',
  'profiles.description': 'Only saved character profiles for the selected book are listed and searched here, grouped under its book title and never mixed with characters from other books. Type a name, an alias, or one or two characters to filter; no AI call is made.',
  'profiles.bookGroupLabel': 'Character profiles · grouped by book title',
  'profiles.bookGroupAria': 'Character profiles for “{title}”',
  'profiles.bookCount': '{count} analyzed character(s)',
  'profiles.filterSummary': 'Search “{query}”: {count} analyzed character(s) matched (of {total}; name, aliases, and archived text are searched)',
  'profiles.noMatchesTitle': 'No analyzed character matches “{query}”',
  'profiles.noMatchesDesc': 'Only this book’s saved profiles were searched; no saved name, alias, or archived text matched. Try just one or two characters, or clear the search to see every character in this book. Profiles from other books never appear here.',
  'profiles.searchLabel': 'Search analyzed character profiles',
  'profiles.searchPlaceholder': 'Enter a name, alias, or one or two characters',
  'profiles.searchButton': 'Search',
  'profiles.emptyTitle': 'No analyzed characters yet',
  'profiles.emptyDesc': 'First find a character in “Character search”, then click “AI analysis” beside the first appearance. The result is saved in this book’s folder.',
  'profiles.emptyTitleForBook': 'No analyzed characters for “{title}” yet',
  'profiles.emptyDescForBook': 'First find a character in “Character search” for “{title}”, then click “AI analysis” beside the first appearance. The result is saved under this book’s own profile group and never under another book.',
  'profiles.loading': 'Loading character profiles for this book…',
  'profiles.aliasCaption': 'Short names / aliases',
  'profiles.noAliases': 'No short name or alias recorded',
  'profiles.searchNameButton': 'Find source in character search',
  'profiles.searchNameAria': 'Search the book for occurrences of “{name}” in Character search',
  'profiles.searchAliasAria': 'Filter analyzed characters by alias “{alias}”',
  'profiles.filterNameAria': 'Filter analyzed characters by name “{name}”',
  'profiles.detailsShow': 'Show profile',
  'profiles.detailsHide': 'Hide profile',
  'profiles.warnings': '{count} profile file(s) could not be read and were skipped.',
  'context.title': 'Chat reading memory',
  'context.ariaLabel': 'Active chat book and reading progress',
  'context.limitedBadge': 'Up to unit {chapter}',
  'context.limitedBadgeLabel': 'Up to {label}',
  'context.fullBadge': 'Full book',
  'context.unsetBadge': 'Not set',
  'context.unsetDesc': 'No active chat book yet. With multiple books, select one below and set it as the current book.',
  'context.progressLimited': 'Read through unit {chapter} of {total} · chat source lookup returns units 1–{chapter} only; later content is hidden',
  'context.progressLimitedLabel': 'Read through {label} ({total} units in total) · chat source lookup returns units 1–{chapter} only; later content is hidden',
  'context.progressFull': '{total} units · no reading limit set; chat can search the full book and character profiles',
  'context.currentBookButton': 'Saved as chat book',
  'context.setBookButton': 'Set as chat book',
  'context.setBookTitle': 'Remember this book as the default for chat lookups until you switch again',
  'context.alreadyCurrentTitle': 'This book is already the saved chat book on this computer',
  'context.profilesAlways': 'Character profiles are not limited by progress',
  'context.progressLabel': 'Update progress: read through unit',
  'context.progressInputAria': 'Chat reading progress: the directory unit number currently read (a whole number starting at 1)',
  'context.progressHint': 'Enter the directory unit number (a whole number from 1, in the order of the chapter list on the left), not the printed chapter number in the book.',
  'context.ofChapters': '/ {total} units',
  'context.saveProgress': 'Save progress',
  'context.clearProgress': 'Clear chapter limit',
  'context.bookSaved': 'Saved active chat book: “{title}”. Chat lookups now use this book until you switch again.',
  'context.bookSavedWithProgress': 'Saved active chat book: “{title}”, and restored its saved progress through unit {chapter}.',
  'context.bookSavedWithProgressLabel': 'Saved active chat book: “{title}”, and restored its saved progress: {label}.',
  'context.progressSaved': 'Saved reading progress: “{title}” is read through unit {chapter}. Chat returns source text only from this unit and earlier; character profiles are unaffected.',
  'context.progressSavedLabel': 'Saved reading progress: “{title}” is read through {label}. Chat returns source text only from this unit and earlier; character profiles are unaffected.',
  'context.progressCleared': 'Cleared the chapter limit for “{title}”. Chat can search the full book again.',
  'context.progressClearedGeneric': 'Cleared the reading progress limit.',
  'field.identity': 'Identity',
  'field.appearance': 'Appearance',
  'field.clothing': 'Clothing',
  'field.personality': 'Personality',
  'field.relationships': 'Relationships',
  'field.none': 'Not explicitly stated in the source text',
  'relationship.line': 'With {target}: {relation}',
  'profile.meta': 'Analyzed by {provider} / {model} at {time}',
  'profile.scopeFull': 'Basis: the full book text ({chars} characters); every quotation was checked against the source',
  'profile.scopeExcerpts': 'Basis: {count} source excerpts ({chars} of {bookChars} characters); every quotation was checked against the source',
  'reader.ariaLabel': 'In-page reader',
  'reader.emptyTitle': 'Read in page',
  'reader.emptyDesc': 'Import and select a book to show its chapters here. Click a search match to jump to its chapter with a highlight.',
  'reader.loading': 'Loading the chapter…',
  'reader.loadingBook': 'Opening the book…',
  'reader.errorTitle': 'Could not load this chapter',
  'reader.bookErrorTitle': 'Could not open this book',
  'reader.chapterSelectAria': 'Choose a chapter',
  'reader.chapterN': 'Unit {n}',
  'reader.position': 'Unit {current} of {total}',
  'reader.prev': 'Previous',
  'reader.next': 'Next',
  'reader.located': 'Highlighted at character {char}',
  'error.network': 'Could not reach the local DSH service. Check that the page is still running and retry.',
  'error.generic': 'The operation did not finish. Please retry.',
  'error.aborted': 'The operation was cancelled.',
  'error.rootRequired': 'Enter the library root folder path.',
  'error.rootNotAbsolute': 'Enter an absolute path (you can use ~ for your home folder).',
  'error.rootTooBroad': 'A whole disk root cannot be the library. Choose or create a dedicated folder.',
  'error.rootNotDirectory': 'That path is not a folder. Choose another one.',
  'error.rootMissing': 'The library root folder does not exist. Choose and save a library folder again.',
  'error.rootWritable': 'Could not create or write to this library folder. Check the path and permissions.',
  'error.indexMissing': 'The local index is missing. Click “Rebuild index”.',
  'error.indexCorrupt': 'The local index is damaged or out of step with the chapter text. Click “Rebuild index”.',
  'error.chapterMissing': 'Chapter text is missing, so the chapter or preview cannot be loaded.',
  'error.bookNotFound': 'This book was not found; it may have been moved out of the library.',
  'error.importTooLarge': 'The EPUB exceeds the 300 MB limit.',
  'error.modelNotConfigured': 'No default model is available. Choose a default model and configure its credentials in DSH settings, then click “AI analysis”.',
  'error.modelUnavailable': 'No model service is available in this environment, so AI analysis cannot run.',
  'error.aiParseFailed': 'The model did not return a valid character-profile JSON document. Nothing was saved; please retry.',
  'error.aiNoEvidence': 'The model’s answer did not pass verification against the source text, so no unsupported information was saved. Retry or use a fuller name.',
  'error.aiEmpty': 'The model returned no usable profile content. Nothing was saved; please retry.',
  'error.aiNoOccurrences': 'That name does not occur in this book, so there is no source text to analyze.',
  'error.aiAborted': 'AI analysis was cancelled.',
  'error.analysisJobLost': 'The analysis was interrupted (DSH may have restarted or the plugin reloaded). Click “AI analysis” to try again.',
  'error.queryRequired': 'Enter a name, short name, or alias.',
  'error.pickerUnavailable': 'No folder picker is available here. Type the path instead.',
  'error.epubInvalid': 'This is not a valid EPUB file; its bibliography or text could not be read.',
  'error.epubNoText': 'No readable text could be extracted from this EPUB (it may be image-only, encrypted, or unsupported).',
  'error.epubEncrypted': 'This EPUB is protected by DRM or encryption, so its text cannot be read.',
  'error.bookCorrupt': 'This book’s local record is damaged and cannot be opened.',
  'error.groupNameRequired': 'Enter a category name.',
  'error.groupNameTooLong': 'Category names can be at most 40 characters.',
  'error.groupNameDuplicate': 'A category with that name already exists. Choose another name.',
  'error.groupNameInvalid': 'Category names cannot contain control characters.',
  'error.groupBookDuplicate': 'A book can be in only one category.',
  'error.groupIdInvalid': 'The category id is invalid or duplicated. Refresh the page and try again.',
  'error.groupViewInvalid': 'The book view setting is invalid.',
  'error.bookGroupsInvalid': 'The category data is invalid. Please try again.',
  'error.bookGroupsLimit': 'You can create at most 100 categories.',
}

const { useState, useEffect, useRef, useMemo } = React

const PACKAGE_NAME = '@calye0414/dsh-epub-character-search'
const PANEL_ID = 'epub-character-search'
const LOCALE_NS = 'epubCharacterSearch'
const API_BASE = '/api/epub-character-search'
const MAX_EPUB_BYTES = 300 * 1024 * 1024
const TOOL_NAME = 'epub_lookup'
const READ_TOOL_NAME = 'epub_read_context'
const SIDE_WIDTH_DEFAULT = 500
const SIDE_WIDTH_MIN = 340
const SIDE_WIDTH_MAX = 760
const SIDE_WIDTH_STORAGE_KEY = 'epubx.sideWidth.v1'

// Chat tool cards publish a small navigation intent before selecting this
// plugin's main panel. The page takes it on mount, or receives it live when it
// is already mounted. No session log or workspace file is involved.
const pageIntentBus = {
  pending: null,
  listeners: new Set(),
  publish(intent) {
    if (!intent || typeof intent !== 'object') return
    this.pending = intent
    for (const listener of [...this.listeners]) {
      try { listener(intent) } catch { /* A stale mount must not block navigation. */ }
    }
  },
  take() {
    const intent = this.pending
    this.pending = null
    return intent
  },
  subscribe(listener) {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  },
}

function clampSideWidth(value, maxWidth = SIDE_WIDTH_MAX) {
  const ceiling = Math.max(SIDE_WIDTH_MIN, Math.min(SIDE_WIDTH_MAX, Math.round(maxWidth)))
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return Math.min(SIDE_WIDTH_DEFAULT, ceiling)
  return Math.min(ceiling, Math.max(SIDE_WIDTH_MIN, Math.round(numeric)))
}

function readStoredSideWidth() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return SIDE_WIDTH_DEFAULT
    const raw = window.localStorage.getItem(SIDE_WIDTH_STORAGE_KEY)
    if (raw === null) return SIDE_WIDTH_DEFAULT
    return clampSideWidth(JSON.parse(raw))
  } catch {
    return SIDE_WIDTH_DEFAULT
  }
}

class ApiError extends Error {
  constructor(code, message, status) {
    super(message || code || 'Request failed')
    this.name = 'ApiError'
    this.code = code || 'UNKNOWN'
    this.status = status || 0
  }
}

async function readApiResponse(response) {
  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }
  if (!response.ok || !payload || payload.ok !== true) {
    const error = payload && payload.error ? payload.error : {}
    throw new ApiError(error.code || `HTTP_${response.status}`, error.message || `HTTP ${response.status}`, response.status)
  }
  return payload
}

async function apiPost(action, payload, signal) {
  let response
  try {
    response = await fetch(`${API_BASE}/${action}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'content-type': 'application/json',
        'x-dsh-epub-search': '1',
      },
      body: JSON.stringify(payload || {}),
      signal,
    })
  } catch (error) {
    if (error && error.name === 'AbortError') throw error
    throw new ApiError('NETWORK', '', 0)
  }
  return readApiResponse(response)
}

async function apiUploadEpub(file, signal) {
  let response
  try {
    response = await fetch(`${API_BASE}/import`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'content-type': 'application/epub+zip',
        'x-dsh-epub-search': '1',
        'x-epub-filename': encodeURIComponent(file.name || 'book.epub'),
      },
      body: file,
      signal,
    })
  } catch (error) {
    if (error && error.name === 'AbortError') throw error
    throw new ApiError('NETWORK', '', 0)
  }
  return readApiResponse(response)
}

const ERROR_KEYS = {
  NETWORK: 'error.network',
  ROOT_REQUIRED: 'error.rootRequired',
  ROOT_NOT_ABSOLUTE: 'error.rootNotAbsolute',
  ROOT_TOO_BROAD: 'error.rootTooBroad',
  ROOT_NOT_DIRECTORY: 'error.rootNotDirectory',
  ROOT_MISSING: 'error.rootMissing',
  ROOT_NOT_WRITABLE: 'error.rootWritable',
  ROOT_NOT_CONFIGURED: 'error.rootMissing',
  INDEX_MISSING: 'error.indexMissing',
  INDEX_CORRUPT: 'error.indexCorrupt',
  INDEX_STALE: 'error.indexCorrupt',
  INDEX_UNREADABLE: 'error.indexCorrupt',
  CHAPTER_MISSING: 'error.chapterMissing',
  CHAPTER_INVALID: 'error.chapterInvalid',
  CHAPTER_NOT_FOUND: 'error.chapterNotFound',
  CHAPTER_AMBIGUOUS: 'error.chapterAmbiguous',
  CHAPTER_OUT_OF_RANGE: 'error.chapterOutOfRange',
  NO_ACTIVE_BOOK: 'error.noActiveBook',
  NO_BOOKS: 'error.noBooks',
  CONTEXT_RANGE_INVALID: 'error.contextRangeInvalid',
  BOOK_NOT_FOUND: 'error.bookNotFound',
  IMPORT_TOO_LARGE: 'error.importTooLarge',
  AI_MODEL_NOT_CONFIGURED: 'error.modelNotConfigured',
  AI_UNAVAILABLE: 'error.modelUnavailable',
  AI_PARSE_FAILED: 'error.aiParseFailed',
  AI_NO_EVIDENCE: 'error.aiNoEvidence',
  AI_EMPTY: 'error.aiEmpty',
  AI_NO_OCCURRENCES: 'error.aiNoOccurrences',
  AI_ABORTED: 'error.aiAborted',
  ANALYSIS_JOB_LOST: 'error.analysisJobLost',
  QUERY_REQUIRED: 'error.queryRequired',
  QUERY_EMPTY: 'error.queryEmpty',
  QUERY_TOO_LONG: 'error.queryTooLong',
  PICKER_UNAVAILABLE: 'error.pickerUnavailable',
  EPUB_INVALID: 'error.epubInvalid',
  EPUB_INVALID_ZIP: 'error.epubInvalid',
  EPUB_NO_TEXT: 'error.epubNoText',
  EPUB_ENCRYPTED: 'error.epubEncrypted',
  BOOK_CORRUPT: 'error.bookCorrupt',
  GROUP_NAME_REQUIRED: 'error.groupNameRequired',
  GROUP_NAME_TOO_LONG: 'error.groupNameTooLong',
  GROUP_NAME_DUPLICATE: 'error.groupNameDuplicate',
  GROUP_NAME_INVALID: 'error.groupNameInvalid',
  GROUP_BOOK_DUPLICATE: 'error.groupBookDuplicate',
  GROUP_ID_INVALID: 'error.groupIdInvalid',
  GROUP_VIEW_INVALID: 'error.groupViewInvalid',
  BOOK_GROUPS_INVALID: 'error.bookGroupsInvalid',
  BOOK_GROUPS_LIMIT: 'error.bookGroupsLimit',
}

function errorText(t, error) {
  if (!error) return ''
  if (typeof error === 'string') return error
  if (error.name === 'AbortError') return t('error.aborted')
  const key = ERROR_KEYS[error.code]
  if (key) return t(key)
  if (typeof error.message === 'string' && error.message) return error.message
  return t('error.generic')
}

function normalizeKey(value) {
  return String(value == null ? '' : value).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

function profileKeys(profile) {
  if (!profile || typeof profile !== 'object') return []
  const keys = [profile.name]
  if (Array.isArray(profile.aliases)) keys.push(...profile.aliases)
  if (Array.isArray(profile.analyzedFrom)) keys.push(...profile.analyzedFrom)
  else if (typeof profile.analyzedFrom === 'string') keys.push(profile.analyzedFrom)
  return keys.filter((value) => typeof value === 'string' && value.trim())
}

function profileMatchesQuery(profile, query) {
  const target = normalizeKey(query)
  if (!target) return false
  return profileKeys(profile).some((key) => normalizeKey(key) === target)
}

/** All searchable text stored in one analyzed-character archive. */
function profileArchiveTexts(profile) {
  if (!profile || typeof profile !== 'object') return []
  const texts = [...profileKeys(profile)]
  for (const fieldName of ['identity', 'appearance', 'clothing', 'personality']) {
    const field = profile[fieldName]
    if (!field || typeof field !== 'object') continue
    if (typeof field.summary === 'string') texts.push(field.summary)
    if (Array.isArray(field.evidence)) {
      for (const quote of field.evidence) if (typeof quote === 'string') texts.push(quote)
    }
  }
  if (Array.isArray(profile.relationships)) {
    for (const relationship of profile.relationships) {
      if (!relationship || typeof relationship !== 'object') continue
      if (typeof relationship.target === 'string') texts.push(relationship.target)
      if (typeof relationship.relation === 'string') texts.push(relationship.relation)
      if (Array.isArray(relationship.evidence)) {
        for (const quote of relationship.evidence) if (typeof quote === 'string') texts.push(quote)
      }
    }
  }
  return texts.filter((text) => typeof text === 'string' && text.trim())
}

/**
 * Substring match inside saved profiles only. One or two characters are valid,
 * aliases are included, and longer queries may match any archived field.
 */
function profileMatchesArchive(profile, query) {
  const target = normalizeKey(query)
  if (!target) return true
  return profileArchiveTexts(profile).some((text) => normalizeKey(text).includes(target))
}

// ── Background AI analysis jobs ─────────────────────────────────────────────
// The host owns the model call; the page keeps job snapshots so searching
// another character, switching books or leaving the panel never interrupts it.

const ANALYSIS_JOB_POLL_MS = 900
const ANALYSIS_JOB_TERMINAL = new Set(['done', 'error'])

function analysisJobFinished(job) {
  return Boolean(job && typeof job === 'object' && ANALYSIS_JOB_TERMINAL.has(job.status))
}

function analysisJobStart(job) {
  const value = Date.parse(job && job.startedAt)
  return Number.isFinite(value) ? value : 0
}

/**
 * Merge fresh host job snapshots into the list this page already knows.
 * A terminal snapshot always wins over a stale running one for the same id.
 * Jobs missing from a status response stay in the page's list until reload,
 * so a transient response cannot make a just-finished result vanish.
 */
function mergeAnalysisJobs(previous, incoming) {
  const byId = new Map()
  for (const job of Array.isArray(previous) ? previous : []) {
    if (job && typeof job === 'object' && typeof job.id === 'string') byId.set(job.id, job)
  }
  for (const job of Array.isArray(incoming) ? incoming : []) {
    if (!job || typeof job !== 'object' || typeof job.id !== 'string') continue
    const existing = byId.get(job.id)
    if (existing && analysisJobFinished(existing) && !analysisJobFinished(job)) continue
    byId.set(job.id, job)
  }
  return [...byId.values()].sort((a, b) => analysisJobStart(a) - analysisJobStart(b) || String(a.id).localeCompare(String(b.id)))
}

// A full status snapshot is authoritative about jobs the host still has. If
// a running job is missing from it long after it started (DSH restarted or
// the plugin was reloaded), stop pretending it still runs: surface an error
// and let polling settle instead of spinning forever.
const ANALYSIS_JOB_LOST_GRACE_MS = 3000

function reconcileAnalysisJobs(previous, incoming, now = Date.now(), graceMs = ANALYSIS_JOB_LOST_GRACE_MS) {
  const merged = mergeAnalysisJobs(previous, incoming)
  const present = new Set()
  for (const job of Array.isArray(incoming) ? incoming : []) {
    if (job && typeof job === 'object' && typeof job.id === 'string') present.add(job.id)
  }
  return merged.map((job) => {
    if (!job || job.status !== 'running' || present.has(job.id)) return job
    if (now - analysisJobStart(job) <= graceMs) return job
    return {
      ...job,
      status: 'error',
      error: { code: 'ANALYSIS_JOB_LOST', message: '' },
      finishedAt: new Date(now).toISOString(),
    }
  })
}

/**
 * Whether a job speaks for the character the reader is looking at: the same
 * typed name, or a saved profile this job was started for (name / alias).
 */
function analysisJobMatchesQuery(job, query, profiles) {
  if (!job || typeof job !== 'object') return false
  const target = normalizeKey(query)
  if (!target) return false
  if (normalizeKey(job.query) === target) return true
  const candidates = []
  if (job.profile && typeof job.profile === 'object') candidates.push(job.profile)
  if (typeof job.profileId === 'string' && Array.isArray(profiles)) {
    const profile = profiles.find((item) => item && item.id === job.profileId)
    if (profile) candidates.push(profile)
  }
  return candidates.some((profile) => profileMatchesQuery(profile, query))
}

/** The latest (most recently started) job for the requested character. */
function latestAnalysisJob(jobs, bookId, query, profiles) {
  if (!bookId || !query || !Array.isArray(jobs)) return null
  let found = null
  for (const job of jobs) {
    if (!job || job.bookId !== bookId) continue
    if (!analysisJobMatchesQuery(job, query, profiles)) continue
    if (!found || analysisJobStart(job) >= analysisJobStart(found)) found = job
  }
  return found
}

/** The shape HitCard already understands: { status, profile?, error?, job? }. */
function analysisStateForQuery(jobs, bookId, query, profiles) {
  const job = latestAnalysisJob(jobs, bookId, query, profiles)
  if (!job) return { status: 'idle' }
  if (job.status === 'running') return { status: 'running', job }
  if (job.status === 'error') {
    return { status: 'error', error: job.error || { code: 'AI_FAILED', message: '' }, job }
  }
  if (job.status === 'done' && job.profile) return { status: 'done', profile: job.profile, job }
  return { status: 'idle' }
}

/** Replace one saved profile in the list, keeping the existing name ordering. */
function mergeProfileIntoSavedList(profiles, profile) {
  if (!profile || typeof profile !== 'object' || typeof profile.id !== 'string') return profiles
  const rest = (Array.isArray(profiles) ? profiles : []).filter((item) => !item || item.id !== profile.id)
  return [...rest, profile].sort((a, b) => String(a.name).localeCompare(String(b.name), 'zh-Hans-CN'))
}

function profileUpdatedTime(profile) {
  const value = Date.parse(profile && profile.updatedAt)
  return Number.isFinite(value) ? value : 0
}

/**
 * Union two saved-profile lists by id. A profiles request that was read
 * before a background job finished can arrive after that job's profile was
 * merged into state; keeping the newer updatedAt stops the stale list from
 * hiding the just-saved profile.
 */
function mergeSavedProfiles(previous, incoming) {
  const byId = new Map()
  for (const list of [previous, incoming]) {
    for (const profile of Array.isArray(list) ? list : []) {
      if (!profile || typeof profile !== 'object' || typeof profile.id !== 'string') continue
      const existing = byId.get(profile.id)
      if (!existing || profileUpdatedTime(profile) >= profileUpdatedTime(existing)) byId.set(profile.id, profile)
    }
  }
  return [...byId.values()].sort((a, b) => String(a.name).localeCompare(String(b.name), 'zh-Hans-CN'))
}

/**
 * Saved profiles are grouped by book id. A response or a finished background
 * job only ever merges into the bucket of the book it belongs to, so profiles
 * from different books can never be mixed into one list by a late response
 * or by switching books while a request is still in flight.
 */
function mergeProfilesForBook(profilesByBook, bookId, incoming) {
  const current = profilesByBook && typeof profilesByBook === 'object' && !Array.isArray(profilesByBook)
    ? profilesByBook
    : {}
  if (typeof bookId !== 'string' || !bookId) return current
  const previous = Array.isArray(current[bookId]) ? current[bookId] : []
  const merged = mergeSavedProfiles(previous, incoming)
  if (merged.length === previous.length && merged.every((profile, index) => profile === previous[index])) return current
  return { ...current, [bookId]: merged }
}

/** Profiles visible for one book only; another book's bucket is never returned. */
function savedProfilesForBook(profilesByBook, bookId) {
  if (typeof bookId !== 'string' || !bookId) return []
  if (!profilesByBook || typeof profilesByBook !== 'object' || Array.isArray(profilesByBook)) return []
  const list = profilesByBook[bookId]
  return Array.isArray(list) ? list : []
}

const ANALYSIS_DISMISSED_STORAGE_KEY = 'epubx.analysisDismissed.v1'

function normalizeDismissedAnalysisJobs(value) {
  const result = {}
  const keys = Array.isArray(value) ? value : (value && typeof value === 'object' ? Object.keys(value) : [])
  for (const key of keys) {
    if (typeof key === 'string' && key && (!value || typeof value === 'object')) result[key] = true
  }
  return result
}

/** Dismissed job notices survive leaving/returning to the page in this tab. */
function readStoredDismissedAnalysisJobs() {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return {}
    const raw = window.sessionStorage.getItem(ANALYSIS_DISMISSED_STORAGE_KEY)
    if (!raw) return {}
    return normalizeDismissedAnalysisJobs(JSON.parse(raw))
  } catch {
    return {}
  }
}

function storeDismissedAnalysisJobs(map) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return
    const ids = Object.keys(map && typeof map === 'object' ? map : {}).filter((key) => map[key]).slice(-100)
    window.sessionStorage.setItem(ANALYSIS_DISMISSED_STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Storage may be unavailable (private mode/quota); dismissal still holds in memory.
  }
}

function formatNumber(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '0'
  return Math.round(number).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

function formatDateTime(iso) {
  if (!iso || typeof iso !== 'string') return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function chapterTextValue(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : ''
}

function clipChapterTitle(title, max = 48) {
  const chars = Array.from(String(title == null ? '' : title))
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : chars.join('')
}

// Many tables of contents already carry a printed number ("第一章 …",
// "Chapter 3", "12、标题"); those titles are shown as written.
function looksLikeNumberedChapter(title) {
  const value = String(title || '').trim()
  return /^第\s*[0-9０-９零〇一二三四五六七八九十百千万两]+\s*[章节回卷篇部话]/.test(value)
    || /^(chapter|ch\.?)\s*[0-9０-９]+/i.test(value)
    || /^[0-9０-９]+\s*[.、:：]/.test(value)
}

function chapterDisplayTitle(t, title) {
  const raw = typeof title === 'string' ? title.trim() : ''
  if (!raw) return t('chapter.untitled')
  // A title that is only a number is a printed chapter number, not a unit number.
  if (/^[0-9０-９]+$/.test(raw) || /^[零〇一二三四五六七八九十百千万两]+$/.test(raw)) {
    return t('chapter.printedNumber', { n: raw })
  }
  const clipped = clipChapterTitle(raw)
  return looksLikeNumberedChapter(clipped) ? clipped : t('chapter.quotedTitle', { title: clipped })
}

function unitOnlyLabel(t, number) {
  const unit = Number(number)
  if (!Number.isFinite(unit) || unit < 1) return ''
  return t('chapter.unitOnly', { number: Math.trunc(unit) })
}

/**
 * Human-readable chapter label. A table-of-contents unit is never called
 * "chapter N": the backend `chapterLabel` always wins, and the local fallback
 * keeps the same "目录单元 N · <title>" shape for payloads that lack it.
 */
function chapterDisplay(t, number, title, label) {
  const explicit = chapterTextValue(label)
  if (explicit) return explicit
  const body = chapterDisplayTitle(t, title)
  const unit = Number(number)
  if (!Number.isFinite(unit) || unit < 1) return body
  return t('chapter.unitLabel', { number: Math.trunc(unit), title: body })
}

function normalizeReadingContext(raw) {
  const value = raw && typeof raw === 'object' ? raw : {}
  const rawActive = value.activeBook && typeof value.activeBook === 'object' && typeof value.activeBook.id === 'string'
    ? value.activeBook
    : null
  const activeBook = rawActive ? {
    id: rawActive.id,
    title: typeof rawActive.title === 'string' ? rawActive.title : '',
    chapterCount: Number(rawActive.chapterCount) || 0,
    progressChapterLabel: chapterTextValue(rawActive.progressChapterLabel) || null,
  } : null
  return {
    activeBookId: activeBook ? activeBook.id : null,
    activeBook,
    explicit: Boolean(value.explicit),
    progressChapter: Number.isInteger(value.progressChapter) ? value.progressChapter : null,
    progressChapterLabel: chapterTextValue(value.progressChapterLabel) || (activeBook ? activeBook.progressChapterLabel : null) || null,
    books: Array.isArray(value.books) ? value.books.filter((book) => book && typeof book.id === 'string') : [],
  }
}

function normalizeState(payload) {
  return {
    configured: Boolean(payload.configured),
    libraryRoot: payload.libraryRoot || null,
    suggestedRoot: payload.suggestedRoot || '',
    rootExists: Boolean(payload.rootExists),
    rootWritable: Boolean(payload.rootWritable),
    books: Array.isArray(payload.books) ? payload.books : [],
    warnings: Array.isArray(payload.warnings) ? payload.warnings : [],
    readingContext: normalizeReadingContext(payload.readingContext),
    bookGroups: normalizeBookGroups(payload.bookGroups),
  }
}

const BOOK_GROUPS_SCHEMA = 1
const BOOK_GROUP_NAME_LIMIT = 40
const BOOK_GROUPS_LIMIT = 100
const BOOK_GROUP_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/

/**
 * Shape display-only categories for rendering/saving. A book can be in at
 * most one category; the ungrouped shelf is derived from everything else.
 */
function normalizeBookGroups(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const groups = []
  const seenIds = new Set()
  const assigned = new Set()
  for (const item of Array.isArray(source.groups) ? source.groups : []) {
    if (groups.length >= BOOK_GROUPS_LIMIT) break
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    if (typeof item.id !== 'string' || !BOOK_GROUP_ID_PATTERN.test(item.id) || seenIds.has(item.id)) continue
    if (typeof item.name !== 'string') continue
    const name = Array.from(item.name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim())
      .slice(0, BOOK_GROUP_NAME_LIMIT).join('')
    if (!name || groups.some((group) => group.name.toLocaleLowerCase() === name.toLocaleLowerCase())) continue
    const bookIds = []
    for (const bookId of Array.isArray(item.bookIds) ? item.bookIds : []) {
      if (typeof bookId !== 'string' || !bookId || assigned.has(bookId)) continue
      assigned.add(bookId)
      bookIds.push(bookId)
    }
    seenIds.add(item.id)
    groups.push({ id: item.id, name, bookIds })
  }
  return {
    schema: BOOK_GROUPS_SCHEMA,
    groups,
    viewMode: source.viewMode === 'grouped' ? 'grouped' : 'flat',
  }
}

/** Folders shown in the grouped book picker, in saved order. */
function bookGroupShelves(books, rawBookGroups) {
  const list = Array.isArray(books) ? books.filter((book) => book && typeof book.id === 'string') : []
  const byId = new Map(list.map((book) => [book.id, book]))
  const placed = new Set()
  const shelves = normalizeBookGroups(rawBookGroups).groups.map((group) => {
    const members = []
    for (const bookId of group.bookIds) {
      const book = byId.get(bookId)
      if (!book || placed.has(bookId)) continue
      placed.add(bookId)
      members.push(book)
    }
    return { id: group.id, name: group.name, kind: 'group', books: members }
  })
  return {
    shelves,
    ungrouped: { id: '__ungrouped__', name: null, kind: 'ungrouped', books: list.filter((book) => !placed.has(book.id)) },
  }
}

function bookGroupIdFor(rawBookGroups, bookId) {
  const group = normalizeBookGroups(rawBookGroups).groups.find((item) => item.bookIds.includes(bookId))
  return group ? group.id : null
}

function createBookGroupId() {
  return `group-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/**
 * The book whose profiles should be opened first: the saved current chat book
 * when it is still in the library, otherwise the first listed book. Merely
 * opening the plugin page never changes the saved chat book.
 */
function preferredBookId(state) {
  if (!state || !Array.isArray(state.books) || state.books.length === 0) return null
  const reading = normalizeReadingContext(state.readingContext)
  const activeId = reading.activeBookId
  if (activeId && state.books.some((book) => book && book.id === activeId)) return activeId
  const first = state.books[0]
  return first && typeof first.id === 'string' ? first.id : null
}

function analysisSuccessText(t, profile) {
  const analysis = profile && profile.analysis ? profile.analysis : {}
  const scope = analysis.evidenceScope || {}
  const params = {
    name: profile ? profile.name : '',
    provider: analysis.provider || '',
    model: analysis.model || '',
    count: scope.excerptCount || 0,
    chars: formatNumber(scope.evidenceChars || 0),
    bookChars: formatNumber(scope.bookChars || 0),
  }
  return scope.mode === 'full' ? t('ai.successFull', params) : t('ai.successExcerpts', params)
}

function Icon({ name, size = 16 }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    focusable: 'false',
    style: { display: 'block', flex: 'none' },
  }
  switch (name) {
    case 'search':
      return h('svg', common, h('circle', { cx: 10.8, cy: 10.8, r: 6.4 }), h('path', { d: 'M15.6 15.6L20.5 20.5' }))
    case 'book':
      return h('svg', common,
        h('path', { d: 'M12 6.5C10.1 5.3 7.6 5 4.5 5.8V18C7.6 17.2 10.1 17.5 12 18.8C13.9 17.5 16.4 17.2 19.5 18V5.8C16.4 5 13.9 5.3 12 6.5Z' }),
        h('path', { d: 'M12 6.5V18.8' }))
    case 'folder':
      return h('svg', common,
        h('path', { d: 'M3.5 7.5C3.5 6.4 4.4 5.5 5.5 5.5H9.2L11.2 8H18.5C19.6 8 20.5 8.9 20.5 10V17.3C20.5 18.4 19.6 19.3 18.5 19.3H5.5C4.4 19.3 3.5 18.4 3.5 17.3V7.5Z' }))
    case 'plus':
      return h('svg', common, h('path', { d: 'M12 5V19' }), h('path', { d: 'M5 12H19' }))
    case 'pencil':
      return h('svg', common,
        h('path', { d: 'M4.5 19.5L5.3 15.6L16.1 4.8L19.2 7.9L8.4 18.7L4.5 19.5Z' }),
        h('path', { d: 'M13.7 7.2L16.8 10.3' }))
    case 'trash':
      return h('svg', common,
        h('path', { d: 'M4.8 6.8H19.2' }),
        h('path', { d: 'M9.2 6.8V4.5H14.8V6.8' }),
        h('path', { d: 'M6.8 6.8L7.8 19.5H16.2L17.2 6.8' }),
        h('path', { d: 'M10.2 10.2V16' }), h('path', { d: 'M13.8 10.2V16' }))
    case 'upload':
      return h('svg', common,
        h('path', { d: 'M12 15.5V4.8' }),
        h('path', { d: 'M7.8 8.8L12 4.6L16.2 8.8' }),
        h('path', { d: 'M4.5 15.3V17.5C4.5 18.6 5.4 19.5 6.5 19.5H17.5C18.6 19.5 19.5 18.6 19.5 17.5V15.3' }))
    case 'sparkle':
      return h('svg', common,
        h('path', { d: 'M11 3.8L12.7 8.8L17.7 10.5L12.7 12.2L11 17.2L9.3 12.2L4.3 10.5L9.3 8.8L11 3.8Z' }),
        h('path', { d: 'M18.3 15.4L19 17.2L20.8 17.9L19 18.6L18.3 20.4L17.6 18.6L15.8 17.9L17.6 17.2L18.3 15.4Z' }))
    case 'settings':
      return h('svg', common,
        h('path', { d: 'M4.5 7H13' }), h('circle', { cx: 16.5, cy: 7, r: 2.2 }), h('path', { d: 'M18.7 7H19.5' }),
        h('path', { d: 'M4.5 12H7.5' }), h('circle', { cx: 11, cy: 12, r: 2.2 }), h('path', { d: 'M13.2 12H19.5' }),
        h('path', { d: 'M4.5 17H12.5' }), h('circle', { cx: 16, cy: 17, r: 2.2 }), h('path', { d: 'M18.2 17H19.5' }))
    case 'refresh':
      return h('svg', common,
        h('path', { d: 'M19.2 11.2C18.8 7.6 15.8 4.8 12.1 4.8C8.8 4.8 6.1 7 5.2 10' }),
        h('path', { d: 'M4.8 12.8C5.2 16.4 8.2 19.2 11.9 19.2C15.2 19.2 17.9 17 18.8 14' }),
        h('path', { d: 'M4.6 6.3L5.2 10L8.9 9.4' }),
        h('path', { d: 'M19.4 17.7L18.8 14L15.1 14.6' }))
    case 'chevronLeft':
      return h('svg', common, h('path', { d: 'M14.5 6.5L9 12L14.5 17.5' }))
    case 'chevronRight':
      return h('svg', common, h('path', { d: 'M9.5 6.5L15 12L9.5 17.5' }))
    case 'chevronDown':
      return h('svg', common, h('path', { d: 'M6.5 9.5L12 15L17.5 9.5' }))
    case 'close':
      return h('svg', common, h('path', { d: 'M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5' }))
    case 'lock':
      return h('svg', common,
        h('rect', { x: 5.5, y: 10.3, width: 13, height: 9.2, rx: 2.2 }),
        h('path', { d: 'M8.3 10.3V8.2C8.3 6 10 4.5 12 4.5C14 4.5 15.7 6 15.7 8.2V10.3' }))
    case 'people':
      return h('svg', common,
        h('circle', { cx: 9.2, cy: 8.3, r: 3.1 }),
        h('path', { d: 'M3.8 19C4.1 15.8 6.3 14 9.2 14C12.1 14 14.3 15.8 14.6 19' }),
        h('path', { d: 'M15.5 5.6C17.2 5.8 18.5 7.2 18.5 9C18.5 10.4 17.7 11.5 16.5 12.1' }),
        h('path', { d: 'M17.2 14.4C19 15.1 20.1 16.7 20.3 19' }))
    case 'info':
      return h('svg', common, h('circle', { cx: 12, cy: 12, r: 8.5 }), h('path', { d: 'M12 10.8V16.3' }), h('circle', { cx: 12, cy: 7.9, r: 0.7, fill: 'currentColor', stroke: 'none' }))
    case 'check':
      return h('svg', common, h('path', { d: 'M5 12.5L9.5 17L19 7.5' }))
    case 'arrowUpRight':
      return h('svg', common, h('path', { d: 'M7 17L17 7' }), h('path', { d: 'M8.5 7H17V15.5' }))
    case 'resize':
      return h('svg', common, h('path', { d: 'M9 6L9 18' }), h('path', { d: 'M15 6L15 18' }))
    case 'warn':
      return h('svg', common, h('path', { d: 'M12 4.5L21 19.5H3L12 4.5Z' }), h('path', { d: 'M12 10V14' }), h('circle', { cx: 12, cy: 16.6, r: 0.7, fill: 'currentColor', stroke: 'none' }))
    default:
      return h('svg', common, h('circle', { cx: 12, cy: 12, r: 8 }))
  }
}

function ProgressBar({ label }) {
  return h('div', { className: 'epubx-progress', role: 'progressbar', 'aria-label': label },
    h('div', { className: 'epubx-progress-bar' }))
}

function NoticeBanner({ notice, onDismiss, t }) {
  if (!notice) return null
  const kind = notice.kind || 'info'
  const iconName = kind === 'success' ? 'check' : kind === 'error' ? 'warn' : kind === 'warn' ? 'warn' : 'info'
  return h('div', {
    className: `epubx-banner epubx-banner-${kind}`,
    role: kind === 'error' ? 'alert' : 'status',
  },
  h('span', { className: 'epubx-banner-icon' }, h(Icon, { name: iconName, size: 15 })),
  h('span', { className: 'epubx-banner-text' }, notice.text),
  onDismiss && h('button', {
    type: 'button', className: 'epubx-banner-close', onClick: onDismiss, 'aria-label': t('banner.dismiss'), title: t('banner.dismiss'),
  }, h(Icon, { name: 'close', size: 14 })))
}

const PROFILE_TOPICS = [
  ['identity', 'field.identity'],
  ['appearance', 'field.appearance'],
  ['clothing', 'field.clothing'],
  ['personality', 'field.personality'],
]

function evidenceList(evidence) {
  if (!Array.isArray(evidence) || evidence.length === 0) return null
  return h('ul', { className: 'epubx-evidence' },
    evidence.map((quote, index) => h('li', { key: index }, quote)))
}

function HitCard({ hit, active, showAliasTerm, matchedProfile, analysis, onOpen, onAnalyze, onViewProfile, t }) {
  const first = Boolean(hit.first)
  const preview = hit.preview || {}
  const chapterText = chapterDisplay(t, hit.chapterNumber, hit.chapterTitle, hit.chapterLabel)
  const analyzing = Boolean(first && analysis && analysis.status === 'running')
  const className = ['epubx-hit', first ? 'epubx-hit-first' : '', active ? 'epubx-hit-active' : ''].filter(Boolean).join(' ')
  let statusNode = null
  if (first && analysis && analysis.status !== 'idle') {
    const parts = []
    if (analysis.status === 'running') {
      parts.push(h('div', { key: 'progress', className: 'epubx-analysis-progress' }, h(ProgressBar, { label: t('progress.analyze') })))
      parts.push(h('div', { key: 'running', className: 'epubx-analysis-running', role: 'status' }, t('ai.runningHint')))
    } else if (analysis.status === 'done' && analysis.profile) {
      parts.push(h('div', { key: 'done', className: 'epubx-analysis-done', role: 'status' }, analysisSuccessText(t, analysis.profile)))
    } else if (analysis.status === 'error') {
      parts.push(h('div', { key: 'error', className: 'epubx-analysis-error', role: 'alert' }, t('ai.failedPrefix', { message: errorText(t, analysis.error) })))
    }
    statusNode = h('div', { className: 'epubx-analysis-state' }, parts)
  }

  return h('li', { className },
    h('article', null,
      h('button', {
        type: 'button',
        className: 'epubx-hit-main',
        onClick: () => onOpen(hit),
        'aria-label': t('hit.openAria', { number: hit.chapterNumber, char: formatNumber(hit.chapterChar) }),
        'aria-current': active ? 'location' : undefined,
      },
      h('span', { className: 'epubx-hit-head' },
        h('span', { className: 'epubx-hit-order', 'aria-hidden': true }, String(hit.order)),
        first ? h('span', { className: 'epubx-first-badge' }, t('hit.first')) : null,
        h('span', { className: 'epubx-hit-chapter' }, chapterText),
        h('span', { className: 'epubx-hit-pos' }, t('hit.position', { char: formatNumber(hit.chapterChar), global: formatNumber(hit.globalChar) })),
        showAliasTerm ? h('span', { className: 'epubx-hit-term' }, t('hit.alias', { term: hit.term })) : null),
      h('p', { className: 'epubx-preview' },
        preview.beforeTruncated ? '…' : '',
        preview.before || '',
        h('mark', { key: 'match', className: 'epubx-preview-match' }, preview.match || ''),
        preview.after || '',
        preview.afterTruncated ? '…' : '')),
      first ? h('div', { className: 'epubx-hit-foot' },
        h('span', { className: 'epubx-hit-foot-note' },
          matchedProfile ? t('ai.profileFoundNote', { name: matchedProfile.name }) : t('ai.costHint')),
        matchedProfile ? h('button', {
          type: 'button',
          className: 'epubx-btn epubx-btn-sm epubx-btn-ghost',
          onClick: () => onViewProfile(matchedProfile.id),
        }, t('ai.viewProfile')) : null,
        h('button', {
          type: 'button',
          className: 'epubx-btn epubx-btn-sm epubx-btn-ai',
          onClick: onAnalyze,
          disabled: analyzing,
          title: matchedProfile ? t('ai.reanalyzeTitle') : t('ai.analyzeTitle'),
        }, h(Icon, { name: 'sparkle', size: 13 }), analyzing ? t('ai.analyzing') : matchedProfile ? t('ai.reanalyze') : t('ai.analyze'))) : null,
      statusNode))
}

function ProfileCard({ profile, expanded, onToggle, onSearch, onFilter, t }) {
  const aliases = Array.isArray(profile.aliases) ? profile.aliases : []
  const filterBy = typeof onFilter === 'function' ? onFilter : () => {}
  const identity = profile.identity && typeof profile.identity.summary === 'string' ? profile.identity.summary : ''
  const analysis = profile.analysis && typeof profile.analysis === 'object' ? profile.analysis : null
  const scope = analysis && analysis.evidenceScope && typeof analysis.evidenceScope === 'object' ? analysis.evidenceScope : null
  const metaText = analysis
    ? t('profile.meta', {
      provider: analysis.provider || '?',
      model: analysis.model || '?',
      time: formatDateTime(analysis.analyzedAt),
    })
    : ''
  let scopeText = ''
  if (scope) {
    scopeText = scope.mode === 'full'
      ? t('profile.scopeFull', { chars: formatNumber(scope.bookChars || scope.evidenceChars || 0) })
      : t('profile.scopeExcerpts', {
        count: scope.excerptCount || 0,
        chars: formatNumber(scope.evidenceChars || 0),
        bookChars: formatNumber(scope.bookChars || 0),
      })
  }

  const body = []
  for (const [key, labelKey] of PROFILE_TOPICS) {
    const field = profile[key]
    const has = field && typeof field === 'object' && typeof field.summary === 'string' && field.summary.trim()
    body.push(h('section', { key, className: 'epubx-field' },
      h('h4', { className: 'epubx-field-label' }, t(labelKey)),
      has
        ? h(React.Fragment, null, h('p', { className: 'epubx-field-text' }, field.summary), evidenceList(field.evidence))
        : h('p', { className: 'epubx-field-none' }, t('field.none'))))
  }
  const relationships = Array.isArray(profile.relationships) ? profile.relationships : []
  body.push(h('section', { key: 'relationships', className: 'epubx-field' },
    h('h4', { className: 'epubx-field-label' }, t('field.relationships')),
    relationships.length > 0
      ? h('ul', { className: 'epubx-rel-list' }, relationships.map((item, index) => h('li', { key: `${item.target}-${item.relation}-${index}`, className: 'epubx-rel-item' },
        h('p', { className: 'epubx-rel-line' }, t('relationship.line', { target: item.target, relation: item.relation })),
        evidenceList(item.evidence))))
      : h('p', { className: 'epubx-field-none' }, t('field.none'))))
  if (metaText) body.push(h('p', { key: 'meta', className: 'epubx-analysis-meta' }, metaText))
  if (scopeText) body.push(h('p', { key: 'scope', className: 'epubx-analysis-meta' }, scopeText))

  return h('article', { className: 'epubx-profile' },
    h('div', { className: 'epubx-profile-head' },
      h('button', {
        type: 'button', className: 'epubx-profile-name-btn', onClick: () => filterBy(profile.name),
        title: t('profiles.filterNameAria', { name: profile.name }),
      }, profile.name),
      h('div', { className: 'epubx-alias-row' },
        h('span', { className: 'epubx-alias-caption' }, t('profiles.aliasCaption')),
        aliases.length > 0
          ? aliases.map((alias) => h('button', {
            key: alias, type: 'button', className: 'epubx-chip-btn', onClick: () => filterBy(alias),
            title: t('profiles.searchAliasAria', { alias }),
          }, alias))
          : h('span', { className: 'epubx-field-none' }, t('profiles.noAliases'))),
      identity ? h('p', { className: 'epubx-profile-identity' }, identity) : null,
      h('div', { className: 'epubx-profile-actions' },
        h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-ghost',
          'aria-expanded': expanded ? 'true' : 'false',
          onClick: () => onToggle(profile.id),
        }, h(Icon, { name: expanded ? 'chevronDown' : 'chevronRight', size: 14 }), expanded ? t('profiles.detailsHide') : t('profiles.detailsShow')),
        h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: () => onSearch(profile.name),
          title: t('profiles.searchNameAria', { name: profile.name }),
        }, h(Icon, { name: 'search', size: 13 }), t('profiles.searchNameButton')))),
    expanded ? h('div', { className: 'epubx-profile-body' }, body) : null)
}

function locateMatchText(match, max = 150) {
  const value = String(match || '')
  if (value.length <= max) return value
  const tail = Math.min(28, Math.floor(max / 4))
  return `${value.slice(0, max - tail)} … ${value.slice(-tail)}`
}

function LocateHitCard({ hit, active, onOpen, t }) {
  const preview = hit.preview || {}
  const approximate = typeof hit.coverage === 'number'
  const chapterText = chapterDisplay(t, hit.chapterNumber, hit.chapterTitle, hit.chapterLabel)
  const className = ['epubx-hit', 'epubx-locate-hit', active ? 'epubx-hit-active' : ''].filter(Boolean).join(' ')
  return h('li', { className },
    h('article', null,
      h('button', {
        type: 'button',
        className: 'epubx-hit-main',
        onClick: () => onOpen(hit),
        'aria-label': t('locate.openAria', { chapter: hit.chapterNumber, char: formatNumber(hit.chapterChar) }),
        'aria-current': active ? 'location' : undefined,
      },
      h('span', { className: 'epubx-hit-head' },
        h('span', { className: 'epubx-hit-order', 'aria-hidden': true }, String(hit.order)),
        approximate ? h('span', { className: 'epubx-approx-badge' }, t('locate.coverage', { percent: hit.coverage })) : null,
        h('span', { className: 'epubx-hit-chapter' }, chapterText),
        h('span', { className: 'epubx-hit-pos' }, t('hit.position', { char: formatNumber(hit.chapterChar), global: formatNumber(hit.globalChar) }))),
      h('p', { className: 'epubx-preview' },
        preview.beforeTruncated ? '…' : '',
        preview.before || '',
        h('mark', { key: 'match', className: 'epubx-preview-match' }, locateMatchText(preview.match)),
        preview.after || '',
        preview.afterTruncated ? '…' : ''))))
}

function ReaderPane({ book, chapters, reader, loading, error, bookError, highlight, markRef, onSelectChapter, onRetryChapter, onRetryBook, t }) {
  const scrollRef = useRef(null)
  const currentIndex = reader ? reader.index : 0

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    if (!highlight || highlight.chapterIndex !== (reader ? reader.index : -1)) el.scrollTop = 0
  }, [reader ? reader.index : -1, highlight ? highlight.hitId : null, highlight ? highlight.chapterIndex : -1])

  let heading = t('reader.emptyTitle')
  if (loading) heading = t('reader.loadingBook')
  else if (reader) heading = chapterDisplay(t, reader.number, reader.title, reader.chapterLabel)

  let bodyNode
  if (!book) {
    bodyNode = h('div', { className: 'epubx-reader-empty' },
      h('span', { className: 'epubx-reader-empty-icon' }, h(Icon, { name: 'book', size: 26 })),
      h('p', { className: 'epubx-reader-empty-title' }, t('reader.emptyTitle')),
      h('p', { className: 'epubx-reader-empty-desc' }, t('reader.emptyDesc')))
  } else if (bookError) {
    bodyNode = h('div', { className: 'epubx-reader-error', role: 'alert' },
      h('p', { className: 'epubx-center-title' }, t('reader.bookErrorTitle')),
      h('p', { className: 'epubx-center-desc' }, errorText(t, bookError)),
      onRetryBook ? h('button', { type: 'button', className: 'epubx-btn', onClick: onRetryBook }, t('boot.retry')) : null)
  } else if (loading) {
    bodyNode = h('div', { className: 'epubx-reader-loading', role: 'status' },
      h(ProgressBar, { label: t('progress.reader') }),
      h('span', null, t('reader.loading')))
  } else if (error) {
    bodyNode = h('div', { className: 'epubx-reader-error', role: 'alert' },
      h('p', { className: 'epubx-center-title' }, t('reader.errorTitle')),
      h('p', { className: 'epubx-center-desc' }, errorText(t, error.error || error)),
      onRetryChapter ? h('button', { type: 'button', className: 'epubx-btn', onClick: onRetryChapter }, t('boot.retry')) : null)
  } else if (reader) {
    const text = reader.text || ''
    let content = text
    if (highlight && highlight.chapterIndex === reader.index) {
      const start = Math.max(0, Math.min(text.length, highlight.start))
      const end = Math.max(start, Math.min(text.length, highlight.end))
      if (end > start) {
        content = h(React.Fragment, null,
          text.slice(0, start),
          h('mark', { key: 'highlight', ref: markRef, className: 'epubx-hl', id: 'epubx-active-highlight' }, text.slice(start, end)),
          text.slice(end))
      }
    }
    const subtitle = [t('reader.position', { current: formatNumber(reader.number), total: formatNumber(chapters.length) })]
    if (highlight && highlight.chapterIndex === reader.index) {
      subtitle.push(t('reader.located', { char: formatNumber(highlight.start + 1) }))
    }
    bodyNode = h('div', { className: 'epubx-reader-scroll', ref: scrollRef },
      h('article', { className: 'epubx-reader-body' },
        h('h2', { className: 'epubx-reader-title' }, chapterDisplay(t, reader.number, reader.title, reader.chapterLabel)),
        h('div', { className: 'epubx-reader-sub' }, subtitle.map((line, index) => h('span', { key: index }, line))),
        h('p', { className: 'epubx-reader-text' }, content)))
  } else {
    bodyNode = h('div', { className: 'epubx-reader-empty' },
      h('span', { className: 'epubx-reader-empty-icon' }, h(Icon, { name: 'book', size: 26 })),
      h('p', { className: 'epubx-reader-empty-title' }, t('reader.emptyTitle')),
      h('p', { className: 'epubx-reader-empty-desc' }, t('reader.emptyDesc')))
  }

  return h('section', { className: 'epubx-reader', 'aria-label': t('reader.ariaLabel') },
    book ? h('div', { className: 'epubx-reader-toolbar' },
      h('div', { className: 'epubx-reader-heading' },
        h('span', { className: 'epubx-reader-book', title: book.title }, book.title),
        h('span', { className: 'epubx-reader-chapter-label' }, heading)),
      chapters.length > 0 ? h('div', { className: 'epubx-reader-controls' },
        h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm',
          disabled: loading || !reader || reader.index <= 0,
          onClick: () => onSelectChapter(currentIndex - 1),
        }, h(Icon, { name: 'chevronLeft', size: 14 }), t('reader.prev')),
        h('select', {
          className: 'epubx-chapter-select',
          'aria-label': t('reader.chapterSelectAria'),
          value: reader ? String(reader.index) : '0',
          disabled: loading || chapters.length === 0,
          onChange: (event) => onSelectChapter(Number(event.target.value)),
        }, chapters.map((chapter) => h('option', { key: chapter.index, value: String(chapter.index) },
          chapterDisplay(t, chapter.number, chapter.title, chapter.chapterLabel)))),
        h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm',
          disabled: loading || !reader || reader.index >= chapters.length - 1,
          onClick: () => onSelectChapter(currentIndex + 1),
        }, t('reader.next'), h(Icon, { name: 'chevronRight', size: 14 }))) : null) : null,
    bodyNode)
}

function PanelIcon({ size }) {
  const px = size || 18
  return h('svg', {
    width: px, height: px, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: 'false',
    style: { display: 'block', flex: 'none' },
  },
  h('path', { d: 'M12 6.6C10.1 5.4 7.6 5.1 4.5 5.9V18.2C7.6 17.4 10.1 17.7 12 18.9C13.9 17.7 16.4 17.4 19.5 18.2V5.9C16.4 5.1 13.9 5.4 12 6.6Z' }),
  h('path', { d: 'M12 6.7V18.9' }),
  h('circle', { cx: 15.7, cy: 11.7, r: 2.8, fill: 'var(--dsw-alias-bg-base)' }),
  h('path', { d: 'M17.8 13.8L20 16.1' }))
}

function EpubSearchPage({ t, pickDirectory }) {
  const [state, setState] = useState(null)
  const [bootError, setBootError] = useState(null)
  const [bootLoading, setBootLoading] = useState(true)
  const [bootNonce, setBootNonce] = useState(0)

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [rootDraft, setRootDraft] = useState('')
  const [settingsError, setSettingsError] = useState(null)
  const [savingRoot, setSavingRoot] = useState(false)

  const [notice, setNotice] = useState(null)
  const [importing, setImporting] = useState(false)

  const [selectedBookId, setSelectedBookId] = useState(null)
  const [bookDetail, setBookDetail] = useState(null)
  const [bookLoading, setBookLoading] = useState(false)
  const [bookError, setBookError] = useState(null)

  // Saved profiles are kept per book id. The profiles visible in the page are
  // always derived from the currently selected book's own bucket.
  const [profilesByBook, setProfilesByBook] = useState({})
  const [profilesLoading, setProfilesLoading] = useState(false)
  const [profilesError, setProfilesError] = useState(null)
  const [profilesWarnings, setProfilesWarnings] = useState([])

  const [activeTab, setActiveTab] = useState('search')
  const [profileQuery, setProfileQuery] = useState('')

  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [results, setResults] = useState(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState(null)
  const [currentHitId, setCurrentHitId] = useState(null)

  const [highlight, setHighlight] = useState(null)
  const [reader, setReader] = useState(null)
  const [readerLoading, setReaderLoading] = useState(false)
  const [readerError, setReaderError] = useState(null)

  const [analysisJobs, setAnalysisJobs] = useState([])
  const [dismissedAnalysisJobs, setDismissedAnalysisJobs] = useState(readStoredDismissedAnalysisJobs)
  const [rebuilding, setRebuilding] = useState(false)
  const [expandedProfiles, setExpandedProfiles] = useState({})

  const [locateQuery, setLocateQuery] = useState('')
  const [locateResults, setLocateResults] = useState(null)
  const [locateSearching, setLocateSearching] = useState(false)
  const [locateError, setLocateError] = useState(null)
  const [sideWidth, setSideWidth] = useState(readStoredSideWidth)
  const [pageIntent, setPageIntent] = useState(null)
  // Display-only book categories. See book-groups.json in the plugin data
  // directory; these never change the library folders on disk.
  const [collapsedGroups, setCollapsedGroups] = useState({})
  const [groupForm, setGroupForm] = useState(null)
  const [groupSaving, setGroupSaving] = useState(false)
  const [groupError, setGroupError] = useState(null)

  const fileInputRef = useRef(null)
  const markRef = useRef(null)
  const bootSeq = useRef(0)
  const bookSeq = useRef(0)
  const chapterSeq = useRef(0)
  const searchSeq = useRef(0)
  const locateSeq = useRef(0)
  const workspaceRef = useRef(null)
  const sideDragRef = useRef(null)
  const analysisStartRef = useRef(null)

  /**
   * Fold host job snapshots into the page: keep the job list current and put
   * every completed profile into the archive bucket of the job's own book.
   * A job for another book updates only that book's bucket; profiles of
   * different books are never merged into one list.
   */
  function applyAnalysisJobs(incoming, options = {}) {
    const list = (Array.isArray(incoming) ? incoming : [])
      .filter((job) => job && typeof job === 'object' && typeof job.id === 'string')
    const reconcile = Boolean(options && options.reconcile)
    if (list.length === 0 && !reconcile) return
    setAnalysisJobs((previous) => (reconcile ? reconcileAnalysisJobs(previous, list) : mergeAnalysisJobs(previous, list)))
    const finishedByBook = new Map()
    for (const job of list) {
      if (!job || job.status !== 'done' || !job.profile || typeof job.bookId !== 'string' || !job.bookId) continue
      const group = finishedByBook.get(job.bookId) || []
      group.push(job.profile)
      finishedByBook.set(job.bookId, group)
    }
    if (finishedByBook.size > 0) {
      // Concurrent analyses can finish out of start order (e.g. two aliases
      // of a not-yet-saved character); mergeSavedProfiles keeps the newest
      // updatedAt per character inside each book's own bucket.
      setProfilesByBook((previous) => {
        let next = previous
        for (const [bookId, finished] of finishedByBook) {
          next = mergeProfilesForBook(next, bookId, finished)
        }
        return next
      })
    }
  }

  async function loadChapter(bookId, chapterIndex) {
    const token = ++chapterSeq.current
    setReaderLoading(true)
    setReaderError(null)
    try {
      const payload = await apiPost('chapter', { bookId, chapterIndex })
      if (token !== chapterSeq.current) return
      setReader({
        index: payload.index,
        number: payload.number,
        title: payload.title,
        chapterLabel: chapterTextValue(payload.chapterLabel) || null,
        text: payload.text || '',
        charCount: payload.charCount,
        chapterCount: payload.chapterCount,
      })
      setReaderLoading(false)
    } catch (error) {
      if (token !== chapterSeq.current) return
      if (error && error.name === 'AbortError') return
      setReaderError({ error, chapterIndex })
      setReaderLoading(false)
    }
  }

  function resetBookView() {
    ++bookSeq.current
    ++chapterSeq.current
    ++searchSeq.current
    ++locateSeq.current
    setSelectedBookId(null)
    setBookDetail(null)
    setBookLoading(false)
    setBookError(null)
    setProfilesByBook({})
    setProfilesLoading(false)
    setProfilesError(null)
    setProfilesWarnings([])
    setActiveTab('search')
    setProfileQuery('')
    setExpandedProfiles({})
    setQuery('')
    setSubmittedQuery('')
    setResults(null)
    setSearching(false)
    setSearchError(null)
    setCurrentHitId(null)
    setHighlight(null)
    setReader(null)
    setReaderLoading(false)
    setReaderError(null)
    setLocateQuery('')
    setLocateResults(null)
    setLocateSearching(false)
    setLocateError(null)
    setGroupForm(null)
    setGroupError(null)
    setCollapsedGroups({})
  }

  function selectBook(bookId) {
    if (!bookId) return
    const bookToken = ++bookSeq.current
    ++chapterSeq.current
    ++searchSeq.current
    ++locateSeq.current
    setSelectedBookId(bookId)
    setBookDetail(null)
    setBookError(null)
    setBookLoading(true)
    // Keep other books' cached buckets: they are never displayed under this
    // book, and switching back can show its own archive immediately.
    setProfilesError(null)
    setProfilesWarnings([])
    setProfilesLoading(true)
    setActiveTab('search')
    setProfileQuery('')
    setExpandedProfiles({})
    setQuery('')
    setSubmittedQuery('')
    setResults(null)
    setSearchError(null)
    setSearching(false)
    setCurrentHitId(null)
    setHighlight(null)
    setReader(null)
    setReaderError(null)
    setReaderLoading(false)
    setLocateQuery('')
    setLocateResults(null)
    setLocateSearching(false)
    setLocateError(null)

    apiPost('book', { bookId }).then((payload) => {
      if (bookToken !== bookSeq.current) return
      setBookDetail({ book: payload.book, chapters: payload.chapters || [], index: payload.index })
      setBookLoading(false)
      loadChapter(bookId, 0)
    }).catch((error) => {
      if (bookToken !== bookSeq.current || (error && error.name === 'AbortError')) return
      setBookError(error)
      setBookLoading(false)
    })

    apiPost('profiles', { bookId }).then((payload) => {
      if (bookToken !== bookSeq.current) return
      setProfilesByBook((previous) => mergeProfilesForBook(previous, bookId, Array.isArray(payload.profiles) ? payload.profiles : []))
      setProfilesWarnings(Array.isArray(payload.warnings) ? payload.warnings : [])
      setProfilesLoading(false)
    }).catch((error) => {
      if (bookToken !== bookSeq.current || (error && error.name === 'AbortError')) return
      setProfilesError(error)
      setProfilesLoading(false)
    })

    // Reconnect to analysis jobs the host kept running (or finished) while
    // this page was away. An older response must not overwrite a newer book.
    apiPost('analysis-status', {}).then((payload) => {
      if (bookToken !== bookSeq.current) return
      applyAnalysisJobs(Array.isArray(payload.jobs) ? payload.jobs : [], { reconcile: true })
    }).catch(() => {
      // Job status is best-effort: the rest of the library stays usable.
    })
  }

  async function refreshProfiles() {
    const bookId = selectedBookId
    if (!bookId) return
    const token = bookSeq.current
    setProfilesLoading(true)
    setProfilesError(null)
    try {
      const payload = await apiPost('profiles', { bookId })
      if (token !== bookSeq.current) return
      setProfilesByBook((previous) => mergeProfilesForBook(previous, bookId, Array.isArray(payload.profiles) ? payload.profiles : []))
      setProfilesWarnings(Array.isArray(payload.warnings) ? payload.warnings : [])
    } catch (error) {
      if (token !== bookSeq.current || (error && error.name === 'AbortError')) return
      setProfilesError(error)
    } finally {
      if (token === bookSeq.current) setProfilesLoading(false)
    }
  }

  async function saveRoot() {
    const value = rootDraft.trim()
    if (!value) {
      setSettingsError({ code: 'ROOT_REQUIRED', message: '' })
      return
    }
    setSavingRoot(true)
    setSettingsError(null)
    try {
      const payload = await apiPost('settings', { libraryRoot: value })
      const next = normalizeState(payload)
      setState(next)
      setRootDraft(next.libraryRoot || value)
      setSettingsOpen(false)
      setBootError(null)
      setNotice({ kind: 'success', text: t('setup.saved') })
      if (next.configured && next.rootExists) {
        const preferred = next.books.find((book) => book.id === selectedBookId) || preferredBookId(next)
        if (preferred) selectBook(preferred.id)
        else resetBookView()
      } else {
        resetBookView()
      }
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setSettingsError(error)
    } finally {
      setSavingRoot(false)
    }
  }

  function changeRootDraft(value) {
    setRootDraft(value)
    if (settingsError) setSettingsError(null)
  }

  async function chooseRoot() {
    if (typeof pickDirectory !== 'function') {
      setSettingsError({ code: 'PICKER_UNAVAILABLE', message: t('setup.pickerUnavailable') })
      return
    }
    try {
      const picked = await pickDirectory()
      if (typeof picked === 'string' && picked) {
        changeRootDraft(picked)
      }
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setSettingsError({ code: 'PICKER_UNAVAILABLE', message: t('setup.pickerUnavailable') })
    }
  }

  function toggleSettings() {
    if (!state || !state.configured || !state.rootExists) return
    if (settingsOpen) {
      setSettingsOpen(false)
      setSettingsError(null)
      setRootDraft(state.libraryRoot || '')
    } else {
      setRootDraft(state.libraryRoot || '')
      setSettingsError(null)
      setSettingsOpen(true)
    }
  }

  function applyReadingContext(raw) {
    const readingContext = normalizeReadingContext(raw)
    setState((previous) => previous ? { ...previous, readingContext } : previous)
    return readingContext
  }

  async function rememberCurrentBook() {
    const bookId = selectedBookId
    if (!bookId) return
    setNotice(null)
    try {
      const payload = await apiPost('context-set-book', { book: bookId })
      const reading = applyReadingContext(payload.readingContext)
      if (!reading.activeBook) return
      const progressLabel = reading.progressChapterLabel
      setNotice({
        kind: 'success',
        text: reading.progressChapter
          ? (progressLabel
            ? t('context.bookSavedWithProgressLabel', { title: reading.activeBook.title, label: progressLabel })
            : t('context.bookSavedWithProgress', { title: reading.activeBook.title, chapter: reading.progressChapter }))
          : t('context.bookSaved', { title: reading.activeBook.title }),
      })
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setNotice({ kind: 'error', text: textError(error) })
    }
  }

  async function saveReadingProgress(event) {
    event.preventDefault()
    const form = event.currentTarget
    const field = form && form.elements ? form.elements.chapter : null
    const rawValue = field ? field.value : ''
    if (String(rawValue).trim() === '') {
      setNotice({ kind: 'error', text: t('error.chapterInvalid') })
      return
    }
    setNotice(null)
    try {
      const payload = await apiPost('context-set-progress', { chapter: Number(rawValue) })
      const reading = applyReadingContext(payload.readingContext)
      if (!reading.activeBook || !reading.progressChapter) return
      setNotice({
        kind: 'success',
        text: reading.progressChapterLabel
          ? t('context.progressSavedLabel', { title: reading.activeBook.title, label: reading.progressChapterLabel })
          : t('context.progressSaved', { title: reading.activeBook.title, chapter: reading.progressChapter }),
      })
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setNotice({ kind: 'error', text: textError(error) })
    }
  }

  async function clearReadingProgress() {
    setNotice(null)
    try {
      const payload = await apiPost('context-clear-progress', {})
      const reading = applyReadingContext(payload.readingContext)
      setNotice({ kind: 'success', text: reading.activeBook ? t('context.progressCleared', { title: reading.activeBook.title }) : t('context.progressClearedGeneric') })
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setNotice({ kind: 'error', text: textError(error) })
    }
  }

  async function handleFileChange(event) {
    const file = event.target.files && event.target.files[0]
    event.target.value = ''
    if (!file) return
    if (!/\.epub$/i.test(file.name || '')) {
      setNotice({ kind: 'error', text: t('import.invalidType') })
      return
    }
    if (typeof file.size === 'number' && file.size > MAX_EPUB_BYTES) {
      setNotice({ kind: 'error', text: t('import.tooLarge') })
      return
    }
    setImporting(true)
    setNotice(null)
    try {
      const payload = await apiUploadEpub(file)
      const next = normalizeState(await apiPost('state', {}))
      setState(next)
      const book = payload.book
      const text = payload.duplicate
        ? t('import.duplicate', { title: book.title })
        : t('import.success', {
          title: book.title,
          chapters: formatNumber(book.chapterCount),
          chars: formatNumber(book.charCount),
        })
      setNotice({ kind: payload.duplicate ? 'info' : 'success', text })
      selectBook(book.id)
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setNotice({ kind: 'error', text: textError(error) })
    } finally {
      setImporting(false)
    }
  }

  function textError(error) {
    return errorText(t, error)
  }

  async function rebuildIndex() {
    const bookId = selectedBookId
    if (!bookId || rebuilding) return
    const token = bookSeq.current
    setRebuilding(true)
    setNotice(null)
    try {
      const payload = await apiPost('rebuild', { bookId })
      setState((previous) => previous
        ? { ...previous, books: previous.books.map((book) => book.id === payload.book.id ? payload.book : book) }
        : previous)
      if (token !== bookSeq.current) return
      setBookDetail({ book: payload.book, chapters: payload.chapters || [], index: payload.index })
      setNotice({
        kind: 'success',
        text: t('books.rebuildSuccess', {
          chapters: formatNumber(payload.chapters.length),
          chars: formatNumber(payload.book.charCount),
        }),
      })
      if (submittedQuery) runSearch(submittedQuery)
    } catch (error) {
      if (error && error.name === 'AbortError') return
      setNotice({ kind: 'error', text: textError(error) })
    } finally {
      setRebuilding(false)
    }
  }

  async function runSearch(raw, options = {}) {
    const value = typeof raw === 'string' ? raw : query
    const bookId = selectedBookId
    if (!bookId) {
      setSearchError({ code: 'BOOK_NOT_FOUND', message: '' })
      return
    }
    const trimmed = value.trim()
    if (!trimmed) {
      setSearchError({ code: 'QUERY_REQUIRED', message: '' })
      return
    }
    const token = ++searchSeq.current
    setQuery(trimmed)
    setSubmittedQuery(trimmed)
    setSearching(true)
    setSearchError(null)
    setResults(null)
    setCurrentHitId(null)
    setHighlight(null)
    try {
      const payload = await apiPost('search', { bookId, query: trimmed })
      if (token !== searchSeq.current) return
      setResults(payload)
      if (options.openFirst && Array.isArray(payload.hits) && payload.hits[0]) openHit(payload.hits[0])
    } catch (error) {
      if (token !== searchSeq.current || (error && error.name === 'AbortError')) return
      setSearchError(error)
    } finally {
      if (token === searchSeq.current) setSearching(false)
    }
  }

  function handleSearchSubmit(event) {
    event.preventDefault()
    runSearch(query)
  }

  async function runLocate(raw, options = {}) {
    const value = typeof raw === 'string' ? raw : locateQuery
    const bookId = selectedBookId
    if (!bookId) {
      setLocateError({ code: 'BOOK_NOT_FOUND', message: '' })
      return
    }
    const trimmed = value.trim()
    if (!trimmed) {
      setLocateError({ code: 'QUERY_REQUIRED', message: '' })
      return
    }
    const token = ++locateSeq.current
    setActiveTab('locate')
    setLocateQuery(trimmed)
    setLocateSearching(true)
    setLocateError(null)
    setLocateResults(null)
    setCurrentHitId(null)
    setHighlight(null)
    try {
      const payload = await apiPost('locate', { bookId, query: trimmed })
      if (token !== locateSeq.current) return
      setLocateResults(payload)
      if (options.openFirst && Array.isArray(payload.hits) && payload.hits[0]) openHit(payload.hits[0])
    } catch (error) {
      if (token !== locateSeq.current || (error && error.name === 'AbortError')) return
      setLocateError(error)
    } finally {
      if (token === locateSeq.current) setLocateSearching(false)
    }
  }

  function handleLocateSubmit(event) {
    event.preventDefault()
    runLocate(locateQuery)
  }

  // Explicit shortcut from a saved profile to global original-text search.
  function searchBookFromProfiles(term) {
    const value = String(term == null ? '' : term).trim()
    if (!value) return
    setActiveTab('search')
    runSearch(value)
  }

  // Name and alias chips filter saved profiles in place; they never switch to
  // the global original-text search.
  function filterProfilesByTerm(term) {
    const value = String(term == null ? '' : term).trim()
    if (!value) return
    setActiveTab('profiles')
    setProfileQuery(value)
  }

  function handleProfileSubmit(event) {
    event.preventDefault()
    setProfileQuery((previous) => previous.trim())
  }

  function openHit(hit) {
    if (!selectedBookId) return
    setCurrentHitId(hit.id)
    setHighlight({ hitId: hit.id, chapterIndex: hit.chapterIndex, start: hit.start, end: hit.end })
    if (!reader || reader.index !== hit.chapterIndex || readerLoading || readerError) {
      loadChapter(selectedBookId, hit.chapterIndex)
    }
  }

  function selectChapter(index) {
    if (!selectedBookId || !bookDetail) return
    if (!Number.isInteger(index) || index < 0 || index >= bookDetail.chapters.length) return
    setCurrentHitId(null)
    setHighlight(null)
    loadChapter(selectedBookId, index)
  }

  async function runAnalysis() {
    const bookId = selectedBookId
    const term = submittedQuery
    const currentAnalysisProfile = analyzedProfile
    if (!bookId || !term || !results || !results.hits || results.hits.length === 0) return
    if (!analysisStartRef.current) analysisStartRef.current = new Set()
    const startKey = `${bookId}:${currentAnalysisProfile ? `profile:${currentAnalysisProfile.id}` : `query:${normalizeKey(term)}`}`
    if (analysisForQuery.status === 'running' || analysisStartRef.current.has(startKey)) return
    analysisStartRef.current.add(startKey)
    try {
      const payload = await apiPost('analyze', {
        bookId,
        query: term,
        profileId: currentAnalysisProfile ? currentAnalysisProfile.id : undefined,
      })
      if (payload && payload.job) applyAnalysisJobs([payload.job])
    } catch (error) {
      if (error && error.name === 'AbortError') return
      // The start request itself failed (e.g. the host is unreachable). Show
      // it on this character just like an error the job reported later.
      const at = new Date().toISOString()
      applyAnalysisJobs([{
        id: `analysis-start-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        bookId,
        query: term,
        status: 'error',
        startedAt: at,
        finishedAt: at,
        error: {
          code: error && error.code ? String(error.code) : 'AI_FAILED',
          message: error && error.message ? String(error.message) : '',
        },
      }])
    } finally {
      analysisStartRef.current.delete(startKey)
    }
  }

  function dismissAnalysisJob(jobId) {
    setDismissedAnalysisJobs((previous) => {
      if (previous && previous[jobId]) return previous
      const next = { ...previous, [jobId]: true }
      storeDismissedAnalysisJobs(next)
      return next
    })
  }

  function toggleProfile(profileId) {
    setExpandedProfiles((previous) => ({ ...previous, [profileId]: !previous[profileId] }))
  }

  function viewProfile(profileId) {
    setExpandedProfiles((previous) => ({ ...previous, [profileId]: true }))
    setActiveTab('profiles')
  }

  /** Open the saved profile of a (possibly other-book) finished job. */
  function openAnalysisProfile(job) {
    if (!job || !job.profile || typeof job.profile.id !== 'string') return
    if (job.bookId !== selectedBookId) selectBook(job.bookId)
    viewProfile(job.profile.id)
  }

  function maxSideWidth() {
    const workspace = workspaceRef.current
    const rect = workspace && typeof workspace.getBoundingClientRect === 'function'
      ? workspace.getBoundingClientRect()
      : null
    if (!rect || !Number.isFinite(rect.width) || rect.width <= 0) return SIDE_WIDTH_MAX
    // Keep at least ~470px for the splitter and the reading column.
    return Math.max(SIDE_WIDTH_MIN, Math.min(SIDE_WIDTH_MAX, rect.width - 470))
  }

  function startSideDrag(event) {
    if (event && event.button !== undefined && event.button !== 0) return
    const start = clampSideWidth(sideWidth, maxSideWidth())
    sideDragRef.current = { pointerId: event ? event.pointerId : undefined, startX: event ? event.clientX : 0, startWidth: start }
    setSideWidth(start)
    try {
      if (event && event.currentTarget && typeof event.currentTarget.setPointerCapture === 'function') {
        event.currentTarget.setPointerCapture(event.pointerId)
      }
    } catch { /* Pointer capture is an enhancement; dragging still works without it. */ }
    if (event && typeof event.preventDefault === 'function') event.preventDefault()
  }

  function moveSideDrag(event) {
    const drag = sideDragRef.current
    if (!drag || !event) return
    if (drag.pointerId !== undefined && event.pointerId !== undefined && drag.pointerId !== event.pointerId) return
    setSideWidth(clampSideWidth(drag.startWidth + (event.clientX - drag.startX), maxSideWidth()))
  }

  function endSideDrag() {
    sideDragRef.current = null
  }

  function handleSplitterKeyDown(event) {
    if (!event) return
    if (event.key === 'Home') {
      setSideWidth(SIDE_WIDTH_MIN)
      event.preventDefault()
      return
    }
    if (event.key === 'End') {
      setSideWidth(clampSideWidth(maxSideWidth(), maxSideWidth()))
      event.preventDefault()
      return
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const step = event.shiftKey ? 48 : 24
    const delta = event.key === 'ArrowLeft' ? -step : step
    setSideWidth(clampSideWidth(sideWidth + delta, maxSideWidth()))
    event.preventDefault()
  }

  const hasRunningAnalysis = analysisJobs.some((job) => job && job.status === 'running')

  // Initial load and explicit retry.
  useEffect(() => {
    const controller = new AbortController()
    let alive = true
    const token = ++bootSeq.current
    setBootLoading(true)
    setBootError(null)
    apiPost('state', {}, controller.signal).then((payload) => {
      if (!alive || token !== bootSeq.current) return
      const next = normalizeState(payload)
      setState(next)
      setRootDraft(next.libraryRoot || next.suggestedRoot || '')
      setBootLoading(false)
      if (next.configured && next.rootExists && next.books.length > 0) {
        // Open on the saved current chat book so this page starts in the same
        // book the reader is focused on; fall back to the first book only when
        // no usable chat book has been saved yet.
        const preferred = preferredBookId(next)
        if (preferred) selectBook(preferred)
      }
    }).catch((error) => {
      if (!alive || token !== bootSeq.current || (error && error.name === 'AbortError')) return
      setBootError(error)
      setBootLoading(false)
    })
    return () => {
      alive = false
      controller.abort()
    }
  }, [bootNonce])

  // Leaving the page never aborts an analysis: the Host owns the job. Poll
  // its snapshots while something is in flight (a remount or reload reconnects
  // through selectBook's analysis-status request and resumes this loop).
  useEffect(() => {
    if (!hasRunningAnalysis) return undefined
    if (typeof window === 'undefined' || typeof window.setTimeout !== 'function') return undefined
    let cancelled = false
    let timer = 0
    const poll = async () => {
      timer = 0
      try {
        const payload = await apiPost('analysis-status', {})
        if (cancelled) return
        applyAnalysisJobs(Array.isArray(payload.jobs) ? payload.jobs : [], { reconcile: true })
      } catch (error) {
        if (error && error.name === 'AbortError') return
      }
      if (!cancelled) timer = window.setTimeout(poll, ANALYSIS_JOB_POLL_MS)
    }
    timer = window.setTimeout(poll, ANALYSIS_JOB_POLL_MS)
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
    }
  }, [hasRunningAnalysis])

  // Receive navigation intents from chat tool cards, either live or on mount.
  useEffect(() => {
    function receive(intent) {
      if (!intent || typeof intent !== 'object') return
      pageIntentBus.pending = null
      setPageIntent({ ...intent })
    }
    const unsubscribe = pageIntentBus.subscribe(receive)
    const pending = pageIntentBus.take()
    if (pending) receive(pending)
    return unsubscribe
  }, [])

  // Remember the user's preferred divider position on this origin.
  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(SIDE_WIDTH_STORAGE_KEY, JSON.stringify(sideWidth))
      }
    } catch { /* Private mode or storage quota must not break the page. */ }
  }, [sideWidth])

  // If a fresh library state has books but no valid selection, open the saved
  // current chat book first (or the first listed book when none is saved).
  useEffect(() => {
    if (pageIntent) return
    if (!state || !state.configured || !state.rootExists) return
    if (state.books.length === 0) return
    if (selectedBookId && state.books.some((book) => book.id === selectedBookId)) return
    if (bookLoading) return
    const preferred = preferredBookId(state)
    if (preferred) selectBook(preferred)
  }, [state, selectedBookId, bookLoading, pageIntent])

  // Turn a chat card's intent into a selected book, tab, query and first hit.
  useEffect(() => {
    if (!pageIntent || !state || !state.configured || !state.rootExists) return
    if (state.books.length === 0) return
    let target = pageIntent.bookId ? state.books.find((book) => book.id === pageIntent.bookId) : null
    if (!target && typeof pageIntent.bookTitle === 'string' && pageIntent.bookTitle) {
      const wanted = normalizeKey(pageIntent.bookTitle)
      target = state.books.find((book) => normalizeKey(book.title) === wanted) || null
    }
    if (!target) target = state.books[0]
    if (!target) return
    if (selectedBookId !== target.id) {
      selectBook(target.id)
      return
    }
    if (bookLoading || !bookDetail || !bookDetail.book || bookDetail.book.id !== target.id) return
    const intent = pageIntent
    setPageIntent(null)
    const wantedQuery = typeof intent.query === 'string' ? intent.query.trim() : ''
    if (!wantedQuery) return
    if (intent.kind === 'character') {
      setProfileQuery('')
      setActiveTab('search')
      setQuery(wantedQuery)
      runSearch(wantedQuery, { openFirst: true })
    } else {
      runLocate(wantedQuery, { openFirst: true })
    }
  }, [pageIntent, state, selectedBookId, bookDetail, bookLoading])

  // Scroll the in-reader highlight into view after its chapter is painted.
  useEffect(() => {
    if (!highlight || !reader || readerLoading || readerError) return
    if (reader.index !== highlight.chapterIndex) return
    let firstFrame = 0
    let secondFrame = 0
    firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        const element = markRef.current
        if (!element || typeof element.scrollIntoView !== 'function') return
        const reduce = typeof window.matchMedia === 'function'
          && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
      })
    })
    return () => {
      window.cancelAnimationFrame(firstFrame)
      window.cancelAnimationFrame(secondFrame)
    }
  }, [highlight, reader, readerLoading, readerError])

  const books = state ? state.books : []
  // Only this book's archive bucket is visible; no other book's profiles can
  // leak into the tab count, filter, heading, analysis matching or profile list.
  const profiles = savedProfilesForBook(profilesByBook, selectedBookId)
  const selectedBook = bookDetail
    ? bookDetail.book
    : (books.find((book) => book.id === selectedBookId) || null)
  const chapters = bookDetail ? bookDetail.chapters : []

  const analyzedProfile = useMemo(() => {
    if (!submittedQuery) return null
    return profiles.find((profile) => profileMatchesQuery(profile, submittedQuery)) || null
  }, [profiles, submittedQuery])

  // What the first hit should show for the character currently on screen.
  // Derived from host job snapshots, so choosing another name never clears it.
  const analysisForQuery = analysisStateForQuery(analysisJobs, selectedBookId, submittedQuery, profiles)

  function renderSetupCard() {
    return h('div', { className: 'epubx-setup-wrap' },
      h('section', { className: 'epubx-setup-card', 'aria-labelledby': 'epubx-setup-title' },
        h('span', { className: 'epubx-setup-icon' }, h(Icon, { name: 'folder', size: 24 })),
        h('h2', { className: 'epubx-setup-title', id: 'epubx-setup-title' }, t('setup.title')),
        h('p', { className: 'epubx-setup-desc' }, t('setup.desc')),
        h('div', { className: 'epubx-setup-field' },
          h('label', { className: 'epubx-label', htmlFor: 'epubx-setup-path' }, t('setup.pathLabel')),
          h('div', { className: 'epubx-field-row' },
            h('input', {
              id: 'epubx-setup-path',
              className: 'epubx-input epubx-input-grow',
              type: 'text',
              value: rootDraft,
              placeholder: t('setup.placeholder'),
              spellCheck: false,
              autoComplete: 'off',
              disabled: savingRoot,
              onChange: (event) => changeRootDraft(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Enter' && !savingRoot) {
                  event.preventDefault()
                  saveRoot()
                }
              },
            }),
            h('button', { type: 'button', className: 'epubx-btn', onClick: chooseRoot, disabled: savingRoot },
              h(Icon, { name: 'folder', size: 15 }), t('common.chooseFolder')),
            h('button', {
              type: 'button', className: 'epubx-btn epubx-btn-primary', onClick: saveRoot,
              disabled: savingRoot || !rootDraft.trim(),
            }, savingRoot ? t('setup.saving') : t('setup.save')))),
        savingRoot ? h(ProgressBar, { label: t('progress.settings') }) : null,
        settingsError ? h('p', { className: 'epubx-inline-error', role: 'alert' }, errorText(t, settingsError)) : null,
        h('p', { className: 'epubx-setup-hint' }, t('setup.hint'))))
  }

  function renderSettingsPanel() {
    return h('section', { className: 'epubx-settings', 'aria-labelledby': 'epubx-settings-title' },
      h('h2', { className: 'epubx-settings-title', id: 'epubx-settings-title' }, t('settings.title')),
      h('p', { className: 'epubx-settings-desc' }, t('setup.desc')),
      h('label', { className: 'epubx-label', htmlFor: 'epubx-settings-path' }, t('setup.pathLabel')),
      h('div', { className: 'epubx-field-row' },
        h('input', {
          id: 'epubx-settings-path',
          className: 'epubx-input epubx-input-grow',
          type: 'text',
          value: rootDraft,
          placeholder: t('setup.placeholder'),
          spellCheck: false,
          autoComplete: 'off',
          disabled: savingRoot,
          onChange: (event) => changeRootDraft(event.target.value),
          onKeyDown: (event) => {
            if (event.key === 'Enter' && !savingRoot) {
              event.preventDefault()
              saveRoot()
            }
          },
        }),
        h('button', { type: 'button', className: 'epubx-btn', onClick: chooseRoot, disabled: savingRoot },
          h(Icon, { name: 'folder', size: 15 }), t('common.chooseFolder')),
        h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-primary', onClick: saveRoot,
          disabled: savingRoot || !rootDraft.trim(),
        }, savingRoot ? t('settings.saving') : t('settings.save')),
        h('button', { type: 'button', className: 'epubx-btn epubx-btn-ghost', onClick: toggleSettings, disabled: savingRoot },
          t('common.cancel'))),
      savingRoot ? h(ProgressBar, { label: t('progress.settings') }) : null,
      settingsError ? h('p', { className: 'epubx-inline-error', role: 'alert' }, errorText(t, settingsError)) : null,
      h('p', { className: 'epubx-setup-hint' }, t('setup.hint')))
  }

  function renderPlaceholder(iconName, title, description, key) {
    return h('div', { key, className: 'epubx-placeholder' },
      h('span', { className: 'epubx-placeholder-icon' }, h(Icon, { name: iconName, size: 17 })),
      h('p', { className: 'epubx-placeholder-title' }, title),
      h('p', { className: 'epubx-placeholder-desc' }, description))
  }

  function adoptBookGroups(raw) {
    const bookGroups = normalizeBookGroups(raw)
    setState((previous) => previous ? { ...previous, bookGroups } : previous)
    return bookGroups
  }

  /**
   * Save the whole display-only grouping state. Controls are disabled while
   * this is in flight, and a failure keeps the previous visible grouping so
   * the page never shows categories that were not persisted.
   */
  async function persistBookGroups(next) {
    if (groupSaving) return false
    setGroupSaving(true)
    setGroupError(null)
    try {
      const payload = await apiPost('book-groups-save', { groups: next.groups, viewMode: next.viewMode })
      adoptBookGroups(payload.bookGroups)
      return true
    } catch (error) {
      if (error && error.name === 'AbortError') return false
      setGroupError(error)
      return false
    } finally {
      setGroupSaving(false)
    }
  }

  function cancelGroupForm() {
    if (groupSaving) return
    setGroupForm(null)
    setGroupError(null)
  }

  function changeBookView(viewMode) {
    if (!state || groupSaving) return
    const current = normalizeBookGroups(state.bookGroups)
    if (current.viewMode === viewMode) return
    setGroupForm(null)
    setGroupError(null)
    persistBookGroups({ ...current, viewMode })
  }

  function startCreateGroup() {
    setGroupError(null)
    setGroupForm({ mode: 'create', name: '' })
  }

  function startRenameGroup(group) {
    setGroupError(null)
    setGroupForm({ mode: 'rename', groupId: group.id, name: group.name })
  }

  function requestDeleteGroup(group) {
    setGroupError(null)
    setCollapsedGroups((previous) => previous[group.id] ? { ...previous, [group.id]: false } : previous)
    setGroupForm({ mode: 'delete', groupId: group.id })
  }

  function changeGroupName(value) {
    setGroupError(null)
    setGroupForm((previous) => previous && previous.mode !== 'delete' ? { ...previous, name: value } : previous)
  }

  function toggleGroupShelf(shelfId) {
    setCollapsedGroups((previous) => ({ ...previous, [shelfId]: !previous[shelfId] }))
  }

  function validateGroupDraft(rawName, groups, exceptId = null) {
    const name = String(rawName || '').replace(/\s+/g, ' ').trim()
    if (!name) return { name, error: { code: 'GROUP_NAME_REQUIRED', message: '' } }
    if (Array.from(name).length > BOOK_GROUP_NAME_LIMIT) {
      return { name, error: { code: 'GROUP_NAME_TOO_LONG', message: '' } }
    }
    const key = name.toLocaleLowerCase()
    if (groups.some((group) => group.id !== exceptId && group.name.toLocaleLowerCase() === key)) {
      return { name, error: { code: 'GROUP_NAME_DUPLICATE', message: '' } }
    }
    return { name, error: null }
  }

  async function submitGroupForm(event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault()
    if (!state || !groupForm || groupForm.mode === 'delete' || groupSaving) return
    const current = normalizeBookGroups(state.bookGroups)
    const form = groupForm
    const draft = validateGroupDraft(form.name, current.groups, form.mode === 'rename' ? form.groupId : null)
    if (draft.error) {
      setGroupError(draft.error)
      return
    }
    let groups
    if (form.mode === 'create') {
      if (current.groups.length >= BOOK_GROUPS_LIMIT) {
        setGroupError({ code: 'BOOK_GROUPS_LIMIT', message: '' })
        return
      }
      groups = [...current.groups, { id: createBookGroupId(), name: draft.name, bookIds: [] }]
    } else if (form.mode === 'rename') {
      const target = current.groups.find((group) => group.id === form.groupId)
      if (!target) {
        setGroupForm(null)
        return
      }
      if (target.name === draft.name) {
        setGroupForm(null)
        return
      }
      groups = current.groups.map((group) => group.id === target.id ? { ...group, name: draft.name } : group)
    } else {
      return
    }
    if (await persistBookGroups({ ...current, groups })) setGroupForm(null)
  }

  async function confirmDeleteGroup() {
    if (!state || groupSaving || !groupForm || groupForm.mode !== 'delete') return
    const current = normalizeBookGroups(state.bookGroups)
    const removedId = groupForm.groupId
    const groups = current.groups.filter((group) => group.id !== removedId)
    if (groups.length === current.groups.length) {
      setGroupForm(null)
      return
    }
    if (!(await persistBookGroups({ ...current, groups }))) return
    setGroupForm(null)
    setCollapsedGroups((previous) => {
      if (!(removedId in previous)) return previous
      const next = { ...previous }
      delete next[removedId]
      return next
    })
  }

  function putSelectedBook(targetId) {
    const bookId = selectedBookId
    const target = typeof targetId === 'string' && targetId ? targetId : null
    if (!state || !bookId || groupSaving) return
    const current = normalizeBookGroups(state.bookGroups)
    if (target !== null && !current.groups.some((group) => group.id === target)) return
    if (bookGroupIdFor(current, bookId) === target) return
    const groups = current.groups.map((group) => {
      const withoutBook = group.bookIds.filter((id) => id !== bookId)
      return { ...group, bookIds: group.id === target ? [...withoutBook, bookId] : withoutBook }
    })
    return persistBookGroups({ ...current, groups })
  }

  function moveSelectedBook(event) {
    const target = event && event.target && typeof event.target.value === 'string' ? event.target.value : ''
    return putSelectedBook(target || null)
  }

  function renderGroupNameForm() {
    if (!groupForm || groupForm.mode === 'delete') return null
    const creating = groupForm.mode === 'create'
    return h('form', {
      key: creating ? 'create-group-form' : `rename-group-form-${groupForm.groupId}`,
      className: `epubx-group-form ${creating ? 'epubx-group-create' : 'epubx-group-rename'}`,
      onSubmit: submitGroupForm,
      noValidate: true,
    },
    h('input', {
      className: 'epubx-input epubx-group-name-input',
      type: 'text',
      value: groupForm.name || '',
      maxLength: BOOK_GROUP_NAME_LIMIT,
      placeholder: t('groups.namePlaceholder'),
      'aria-label': creating ? t('groups.createAria') : t('groups.renameAria'),
      disabled: groupSaving,
      autoFocus: true,
      autoComplete: 'off',
      onChange: (event) => changeGroupName(event.target.value),
      onKeyDown: (event) => {
        if (event.key === 'Escape' && !groupSaving) {
          event.preventDefault()
          cancelGroupForm()
        }
      },
    }),
    h('button', {
      type: 'submit', className: 'epubx-btn epubx-btn-primary epubx-btn-sm',
      disabled: groupSaving || !String(groupForm.name || '').trim(),
    }, groupSaving ? t('groups.saving') : creating ? t('groups.create') : t('groups.save')),
    h('button', {
      type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-ghost',
      disabled: groupSaving, onClick: cancelGroupForm,
    }, t('common.cancel')),
    groupError ? h('p', { key: 'form-error', className: 'epubx-group-form-error', role: 'alert' }, textError(groupError)) : null)
  }

  function renderGroupShelf(shelf, ungrouped) {
    const collapsed = Boolean(collapsedGroups[shelf.id])
    const name = ungrouped ? t('groups.ungrouped') : shelf.name
    const count = shelf.books.length
    const containsSelected = Boolean(selectedBookId && shelf.books.some((book) => book.id === selectedBookId))
    const renaming = Boolean(groupForm && groupForm.mode === 'rename' && groupForm.groupId === shelf.id)
    const deleting = Boolean(groupForm && groupForm.mode === 'delete' && groupForm.groupId === shelf.id)
    const putTitle = selectedBook
      ? (ungrouped
        ? t('groups.moveOutTitle', { title: selectedBook.title })
        : t('groups.putHereTitle', { title: selectedBook.title, name }))
      : ''
    const putButton = selectedBook && !containsSelected && !deleting
      ? h('button', {
        type: 'button',
        className: `epubx-btn epubx-btn-sm epubx-group-put${ungrouped ? '' : ' epubx-btn-primary'}`,
        disabled: groupSaving,
        title: putTitle,
        'aria-label': putTitle,
        onClick: () => { putSelectedBook(ungrouped ? null : shelf.id) },
      }, ungrouped ? null : h(Icon, { name: 'plus', size: 12 }), t(ungrouped ? 'groups.moveOut' : 'groups.putHere'))
      : null
    const parts = []
    if (renaming) {
      parts.push(renderGroupNameForm())
    } else {
      parts.push(h('div', { key: 'head', className: 'epubx-group-head' },
        h('button', {
          type: 'button', className: 'epubx-group-toggle',
          'aria-expanded': collapsed ? 'false' : 'true',
          title: collapsed ? t('groups.expand') : t('groups.collapse'),
          onClick: () => toggleGroupShelf(shelf.id),
        },
        h(Icon, { name: collapsed ? 'chevronRight' : 'chevronDown', size: 13 }),
        h(Icon, { name: 'folder', size: 15 }),
        h('span', { className: 'epubx-group-name', title: name }, name),
        h('span', { className: 'epubx-group-count' }, formatNumber(count))),
        putButton,
        containsSelected ? h('span', { key: 'current', className: 'epubx-group-current', title: selectedBook ? selectedBook.title : '' }, t('groups.current')) : null,
        !ungrouped ? h('div', { key: 'actions', className: 'epubx-group-actions' },
          h('button', {
            type: 'button', className: 'epubx-icon-btn', disabled: groupSaving,
            title: t('groups.rename'), 'aria-label': t('groups.renameNamed', { name }),
            onClick: () => startRenameGroup(shelf),
          }, h(Icon, { name: 'pencil', size: 13 })),
          h('button', {
            type: 'button', className: 'epubx-icon-btn epubx-icon-btn-danger', disabled: groupSaving,
            title: t('groups.delete'), 'aria-label': t('groups.deleteNamed', { name }),
            onClick: () => requestDeleteGroup(shelf),
          }, h(Icon, { name: 'trash', size: 13 }))) : null))
    }
    if (deleting) {
      parts.push(h('div', {
        key: 'delete-confirm', className: 'epubx-group-confirm', role: 'alertdialog', 'aria-label': t('groups.deleteTitle'),
        onKeyDown: (event) => {
          if (event.key === 'Escape' && !groupSaving) {
            event.preventDefault()
            cancelGroupForm()
          }
        },
      },
        h('p', null, t('groups.deleteConfirm', { name })),
        groupError ? h('p', { key: 'confirm-error', className: 'epubx-group-confirm-error', role: 'alert' }, textError(groupError)) : null,
        h('div', { className: 'epubx-group-confirm-actions' },
          h('button', {
            type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-danger',
            disabled: groupSaving, onClick: confirmDeleteGroup,
          }, t('groups.delete')),
          h('button', {
            type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-ghost',
            disabled: groupSaving, autoFocus: true, onClick: cancelGroupForm,
          }, t('common.cancel')))))
    }
    if (!collapsed) {
      if (shelf.books.length === 0) {
        parts.push(h('p', { key: 'empty', className: 'epubx-group-empty' },
          ungrouped ? t('groups.emptyUngrouped') : t('groups.emptyGroup')))
      } else {
        parts.push(h('ul', { key: 'books', className: 'epubx-group-books' }, shelf.books.map((book) => {
          const active = book.id === selectedBookId
          const authors = Array.isArray(book.authors) ? book.authors.filter(Boolean).join(' / ') : ''
          return h('li', { key: book.id },
            h('button', {
              type: 'button',
              'data-book-id': book.id,
              className: `epubx-group-book${active ? ' is-selected' : ''}`,
              'aria-current': active ? 'true' : undefined,
              title: authors ? `${book.title} — ${authors}` : book.title,
              onClick: () => { if (!groupSaving) selectBook(book.id) },
            },
            h('span', { className: 'epubx-group-book-mark', 'aria-hidden': true },
              active ? h(Icon, { name: 'check', size: 13 }) : null),
            h('span', { className: 'epubx-group-book-text' },
              h('span', { className: 'epubx-group-book-title' }, book.title),
              authors ? h('span', { className: 'epubx-group-book-authors' }, authors) : null)))
        })))
      }
    }
    return h('section', {
      key: `shelf-${shelf.id}`,
      'data-group-id': shelf.id,
      className: `epubx-group-shelf${ungrouped ? ' epubx-group-shelf-ungrouped' : ''}`,
      'aria-label': t('groups.shelfAria', { name, count: formatNumber(count) }),
    }, parts)
  }

  function renderBookGroupPicker(bookGroups, shelves) {
    const parts = []
    if (groupForm && groupForm.mode === 'create') {
      parts.push(h('div', { key: 'create', className: 'epubx-group-toolbar' }, renderGroupNameForm()))
    } else {
      parts.push(h('div', { key: 'toolbar', className: 'epubx-group-toolbar' },
        h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm', disabled: groupSaving || bookGroups.groups.length >= BOOK_GROUPS_LIMIT,
          onClick: startCreateGroup,
        }, h(Icon, { name: 'plus', size: 13 }), t('groups.new'))))
    }
    if (selectedBook && bookGroups.groups.length > 0) {
      parts.push(h('div', { key: 'assign', className: 'epubx-book-assign' },
        h('label', { className: 'epubx-assign-label', htmlFor: 'epubx-book-group-select' }, t('groups.assignLabel')),
        h('select', {
          id: 'epubx-book-group-select', className: 'epubx-select epubx-group-assign-select',
          value: bookGroupIdFor(bookGroups, selectedBook.id) || '',
          disabled: groupSaving,
          onChange: moveSelectedBook,
        },
        h('option', { value: '' }, t('groups.ungrouped')),
        bookGroups.groups.map((group) => h('option', { key: group.id, value: group.id }, group.name)))))
    }
    if (bookGroups.groups.length === 0) {
      parts.push(h('p', { key: 'no-groups', className: 'epubx-group-intro' }, t('groups.empty')))
    }
    const shelfNodes = shelves.shelves.map((shelf) => renderGroupShelf(shelf, false))
    // Keep the Ungrouped shelf visible even when empty: it is also the
    // explicit “Move back to Ungrouped” destination for the selected book.
    shelfNodes.push(renderGroupShelf(shelves.ungrouped, true))
    parts.push(h('div', { key: 'shelves', className: 'epubx-group-shelves' }, shelfNodes))
    parts.push(h('p', { key: 'display-note', className: 'epubx-note epubx-groups-note' }, t('groups.displayNote')))
    return h('div', { key: 'group-picker', className: 'epubx-group-picker' }, parts)
  }

  function renderBooksSection() {
    const children = []
    const bookGroups = normalizeBookGroups(state ? state.bookGroups : null)
    const groupedView = bookGroups.viewMode === 'grouped'
    children.push(h('div', { key: 'heading', className: 'epubx-book-picker-head' },
      h('label', { className: 'epubx-label', htmlFor: groupedView ? undefined : 'epubx-book-select' }, t('books.selectLabel')),
      books.length > 0 ? h('div', { className: 'epubx-view-switch', role: 'group', 'aria-label': t('groups.viewAria') },
        h('button', {
          type: 'button', className: `epubx-view-btn${!groupedView ? ' is-active' : ''}`,
          'aria-pressed': !groupedView ? 'true' : 'false', disabled: groupSaving,
          onClick: () => changeBookView('flat'),
        }, t('groups.viewFlat')),
        h('button', {
          type: 'button', className: `epubx-view-btn${groupedView ? ' is-active' : ''}`,
          'aria-pressed': groupedView ? 'true' : 'false', disabled: groupSaving,
          onClick: () => changeBookView('grouped'),
        }, t('groups.viewGrouped'))) : null))
    if (groupError && !groupForm) {
      children.push(h('p', { key: 'group-error', className: 'epubx-inline-error', role: 'alert' }, textError(groupError)))
    }
    if (books.length > 0) {
      if (groupedView) {
        children.push(renderBookGroupPicker(bookGroups, bookGroupShelves(books, bookGroups)))
      } else {
        children.push(h('select', {
          key: 'select',
          id: 'epubx-book-select',
          className: 'epubx-select',
          value: selectedBookId || '',
          disabled: importing,
          onChange: (event) => { if (event.target.value) selectBook(event.target.value) },
        }, books.map((book) => h('option', { key: book.id, value: book.id },
          book.authors && book.authors.length > 0 ? `${book.title} — ${book.authors.join('、')}` : book.title))))
      }
    }
    if (books.length === 0) {
      children.push(renderPlaceholder('book', t('books.emptyTitle'), t('books.emptyDesc'), 'empty'))
    } else if (selectedBook) {
      const ready = selectedBook.indexStatus === 'ready'
      const bookChildren = [
        h('h2', { key: 'title', className: 'epubx-book-title' }, selectedBook.title),
        h('p', { key: 'authors', className: 'epubx-book-authors' },
          selectedBook.authors && selectedBook.authors.length > 0 ? selectedBook.authors.join(' / ') : t('books.unknownAuthor')),
        h('div', { key: 'meta', className: 'epubx-book-meta' },
          h('span', null, t('books.stats', {
            chapters: formatNumber(selectedBook.chapterCount),
            chars: formatNumber(selectedBook.charCount),
          })),
          selectedBook.language ? h('span', null, selectedBook.language) : null),
        h('div', { key: 'actions', className: 'epubx-book-actions' },
          ready
            ? h('span', { className: 'epubx-status' },
              h('span', { className: 'epubx-dot', 'aria-hidden': true }),
              selectedBook.indexBuiltAt
                ? t('books.indexReadyAt', { time: formatDateTime(selectedBook.indexBuiltAt) })
                : t('books.indexReady'))
            : h('span', { className: 'epubx-status epubx-status-warn', role: 'status' },
              h('span', { className: 'epubx-dot epubx-dot-warn', 'aria-hidden': true }),
              t('books.indexMissing')),
          h('button', {
            type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: rebuildIndex,
            disabled: rebuilding || bookLoading || importing,
          }, h(Icon, { name: 'refresh', size: 13 }), rebuilding ? t('books.rebuilding') : t('books.rebuild'))),
      ]
      if (!ready) bookChildren.push(h('p', { key: 'missing-hint', className: 'epubx-note' }, t('books.indexMissingHint')))
      if (rebuilding || bookLoading) {
        bookChildren.push(h('div', { key: 'progress' }, h(ProgressBar, { label: rebuilding ? t('progress.rebuild') : t('progress.book') })))
      }
      if (bookError) {
        bookChildren.push(h('div', { key: 'book-error', className: 'epubx-inline-error', role: 'alert' },
          h('span', null, textError(bookError)),
          h('button', {
            type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: () => { if (selectedBookId) selectBook(selectedBookId) },
          }, t('boot.retry'))))
      }
      bookChildren.push(h('p', { key: 'note', className: 'epubx-note' }, t('books.folderNote')))
      children.push(h('div', { key: 'card', className: 'epubx-book-card' }, bookChildren))
    } else if (bookLoading) {
      children.push(h('div', { key: 'loading', className: 'epubx-inline-loading', role: 'status' },
        h(ProgressBar, { label: t('progress.book') }), h('span', null, t('reader.loadingBook'))))
    }
    return h('section', {
      className: 'epubx-book-section', 'aria-label': t('books.label'),
      'aria-busy': groupSaving ? 'true' : undefined,
    }, children)
  }

  function renderTabs() {
    return h('div', { className: 'epubx-tabs', role: 'tablist', 'aria-label': t('tabs.ariaLabel') },
      h('button', {
        type: 'button', role: 'tab', id: 'epubx-tab-search', className: 'epubx-tab',
        'aria-selected': activeTab === 'search' ? 'true' : 'false',
        'aria-controls': 'epubx-panel-search',
        onClick: () => setActiveTab('search'),
      }, t('tab.search')),
      h('button', {
        type: 'button', role: 'tab', id: 'epubx-tab-profiles', className: 'epubx-tab',
        'aria-selected': activeTab === 'profiles' ? 'true' : 'false',
        'aria-controls': 'epubx-panel-profiles',
        onClick: () => setActiveTab('profiles'),
      }, t('tab.profiles'), h('span', { className: 'epubx-tab-count' }, String(profiles.length))),
      h('button', {
        type: 'button', role: 'tab', id: 'epubx-tab-locate', className: 'epubx-tab',
        'aria-selected': activeTab === 'locate' ? 'true' : 'false',
        'aria-controls': 'epubx-panel-locate',
        onClick: () => setActiveTab('locate'),
      }, t('tab.locate')))
  }

  /**
   * Background analysis strip. The job shown on the current character's hit
   * card is omitted while that card is on screen; everything else that is
   * running or that finished/failed (any book) gets a compact row with its
   * own actions.
   */
  function renderAnalysisQueue() {
    if (!selectedBookId) return null
    // The hit card is rendered only inside the visible search results. On
    // other tabs (or before results exist) the queue carries the state too.
    const searchOnScreen = activeTab === 'search' && !searching && Boolean(results)
      && Array.isArray(results.hits) && results.hits.length > 0
    const currentJobId = searchOnScreen && analysisForQuery && analysisForQuery.job ? analysisForQuery.job.id : null
    const entries = []
    let runningCount = 0
    for (const job of analysisJobs) {
      if (!job || typeof job !== 'object' || typeof job.id !== 'string') continue
      if (job.status === 'running') {
        if (job.id === currentJobId) continue
        runningCount += 1
        const otherBook = job.bookId !== selectedBookId
        entries.push(h('div', { key: job.id, className: 'epubx-analysis-queue-item', role: 'status' },
          h('div', { className: 'epubx-analysis-queue-line' },
            h(Icon, { name: 'sparkle', size: 13 }),
            h('span', { className: 'epubx-analysis-queue-text' },
              otherBook && job.bookTitle
                ? t('ai.backgroundRunningBook', { book: job.bookTitle, query: job.query })
                : t('ai.backgroundRunning', { query: job.query }))),
          h('div', { className: 'epubx-analysis-queue-progress' }, h(ProgressBar, { label: t('progress.analyze') }))))
        continue
      }
      if (job.id === currentJobId || dismissedAnalysisJobs[job.id]) continue
      // Older finished attempts for a character stay in the job list (and in
      // /analysis-status) for history; only the latest attempt is a notice.
      const latestForCharacter = latestAnalysisJob(analysisJobs, job.bookId, job.query, profiles)
      if (!latestForCharacter || latestForCharacter.id !== job.id) continue
      const otherBook = job.bookId !== selectedBookId
      if (job.status === 'done') {
        entries.push(h('div', { key: job.id, className: 'epubx-analysis-queue-item epubx-analysis-queue-done', role: 'status' },
          h('div', { className: 'epubx-analysis-queue-line' },
            h(Icon, { name: 'check', size: 13 }),
            h('span', { className: 'epubx-analysis-queue-text' },
              otherBook && job.bookTitle
                ? t('ai.backgroundDoneBook', { book: job.bookTitle, query: job.query })
                : t('ai.backgroundDone', { query: job.query }))),
          h('div', { className: 'epubx-analysis-queue-actions' },
            job.profile && job.profile.id
              ? h('button', { type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: () => openAnalysisProfile(job) }, t('ai.viewProfile'))
              : null,
            h('button', {
              type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-ghost',
              onClick: () => dismissAnalysisJob(job.id),
              'aria-label': t('ai.backgroundDismiss'), title: t('ai.backgroundDismiss'),
            }, h(Icon, { name: 'close', size: 12 }), t('ai.backgroundDismiss')))))
      } else if (job.status === 'error') {
        entries.push(h('div', { key: job.id, className: 'epubx-analysis-queue-item epubx-analysis-queue-error', role: 'alert' },
          h('div', { className: 'epubx-analysis-queue-line' },
            h(Icon, { name: 'warn', size: 13 }),
            h('span', { className: 'epubx-analysis-queue-text' },
              otherBook && job.bookTitle
                ? t('ai.backgroundFailedBook', { book: job.bookTitle, query: job.query, message: errorText(t, job.error) })
                : t('ai.backgroundFailed', { query: job.query, message: errorText(t, job.error) }))),
          h('div', { className: 'epubx-analysis-queue-actions' },
            h('button', {
              type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-ghost',
              onClick: () => dismissAnalysisJob(job.id),
              'aria-label': t('ai.backgroundDismiss'), title: t('ai.backgroundDismiss'),
            }, h(Icon, { name: 'close', size: 12 }), t('ai.backgroundDismiss')))))
      }
    }
    if (entries.length === 0) return null
    return h('section', { className: 'epubx-analysis-queue', 'aria-label': t('ai.backgroundTitle'), 'data-running': runningCount > 0 ? 'true' : 'false' },
      h('div', { className: 'epubx-analysis-queue-head' },
        h('span', { className: 'epubx-analysis-queue-title' }, t('ai.backgroundTitle')),
        runningCount > 0 ? h('span', { className: 'epubx-analysis-queue-count' }, String(runningCount)) : null),
      entries)
  }

  function renderSearchPanel() {
    const parts = []
    parts.push(h('form', { key: 'form', className: 'epubx-search-form', role: 'search', onSubmit: handleSearchSubmit },
      h('div', { className: 'epubx-search-box' },
        h('span', { className: 'epubx-search-icon' }, h(Icon, { name: 'search', size: 15 })),
        h('input', {
          id: 'epubx-query', className: 'epubx-input', type: 'search', value: query,
          placeholder: t('search.placeholder'), 'aria-label': t('search.label'),
          autoComplete: 'off', spellCheck: false, enterKeyHint: 'search',
          disabled: searching || importing || !selectedBookId,
          onChange: (event) => setQuery(event.target.value),
        })),
      h('button', {
        type: 'submit', className: 'epubx-btn epubx-btn-primary epubx-search-submit',
        disabled: searching || !query.trim() || !selectedBookId,
      }, t('search.button'))))
    parts.push(h('p', { key: 'local-note', className: 'epubx-local-note' },
      h(Icon, { name: 'lock', size: 12 }), h('span', null, t('search.localOnly'))))

    if (searching) {
      parts.push(h('div', { key: 'searching', className: 'epubx-inline-loading', role: 'status' },
        h(ProgressBar, { label: t('progress.search') }), h('span', null, t('search.searching'))))
    }
    if (searchError) {
      const indexIssue = searchError.code && String(searchError.code).startsWith('INDEX_')
      parts.push(h('div', { key: 'search-error', className: 'epubx-inline-error', role: 'alert' },
        h('span', null, errorText(t, searchError)),
        indexIssue ? h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: rebuildIndex, disabled: rebuilding || bookLoading,
        }, rebuilding ? t('books.rebuilding') : t('books.rebuild')) : null))
    }
    if (!searching && !searchError && !results) {
      parts.push(renderPlaceholder('people', t('search.hintTitle'), t('search.hintDesc'), 'search-hint'))
    }
    if (!searching && results) {
      if (results.total === 0) {
        parts.push(renderPlaceholder('search', t('search.noHitsTitle', { query: results.query }), t('search.noHitsDesc'), 'no-hits'))
      } else {
        parts.push(h('p', { key: 'summary', className: 'epubx-search-summary' },
          results.truncated
            ? t('search.summaryWithLimit', { query: results.query, total: formatNumber(results.total), limit: results.limit })
            : t('search.summaryAll', { query: results.query, total: formatNumber(results.total) })))
        if (Array.isArray(results.matchedProfiles) && results.matchedProfiles.length > 0) {
          const names = results.matchedProfiles.map((profile) => profile.name).join('、')
          parts.push(h('p', { key: 'matched', className: 'epubx-search-expanded' },
            results.matchedProfiles.length === 1
              ? t('search.matchedOne', { name: names })
              : t('search.matchedMany', { count: results.matchedProfiles.length, names })))
        }
        parts.push(h('ol', { key: 'hits', className: 'epubx-hits' },
          results.hits.map((hit) => h(HitCard, {
            key: hit.id,
            hit,
            active: currentHitId === hit.id,
            showAliasTerm: normalizeKey(hit.term) !== normalizeKey(results.query),
            matchedProfile: hit.first ? analyzedProfile : null,
            analysis: hit.first ? analysisForQuery : null,
            onOpen: openHit,
            onAnalyze: runAnalysis,
            onViewProfile: viewProfile,
            t,
          }))))
      }
    }
    return parts
  }

  function renderProfilesPanel() {
    const parts = []
    const profileBookTitle = selectedBook && typeof selectedBook.title === 'string' ? selectedBook.title : ''
    const hasProfileFilter = normalizeKey(profileQuery).length > 0
    const visibleProfiles = hasProfileFilter
      ? profiles.filter((profile) => profileMatchesArchive(profile, profileQuery))
      : profiles
    // The archive is grouped by book title: this heading names the one book
    // whose profiles are listed, filtered and counted below.
    if (profileBookTitle) {
      parts.push(h('section', {
        key: 'book-group', className: 'epubx-profile-book',
        'aria-label': t('profiles.bookGroupAria', { title: profileBookTitle }),
      },
        h('span', { className: 'epubx-profile-book-icon', 'aria-hidden': true }, h(Icon, { name: 'book', size: 16 })),
        h('div', { className: 'epubx-profile-book-main' },
          h('div', { className: 'epubx-profile-book-head' },
            h('span', { className: 'epubx-profile-book-label' }, t('profiles.bookGroupLabel')),
            h('span', { className: 'epubx-profile-book-count' }, t('profiles.bookCount', { count: profiles.length }))),
          h('h2', { className: 'epubx-profile-book-title', title: profileBookTitle }, '《' + profileBookTitle + '》'))))
    }
    parts.push(h('p', { key: 'desc', className: 'epubx-search-summary' }, t('profiles.description')))
    parts.push(h('form', { key: 'form', className: 'epubx-search-form', role: 'search', onSubmit: handleProfileSubmit },
      h('div', { className: 'epubx-search-box' },
        h('span', { className: 'epubx-search-icon' }, h(Icon, { name: 'search', size: 15 })),
        h('input', {
          id: 'epubx-profile-query', className: 'epubx-input', type: 'search', value: profileQuery,
          placeholder: t('profiles.searchPlaceholder'), 'aria-label': t('profiles.searchLabel'),
          autoComplete: 'off', spellCheck: false, enterKeyHint: 'search',
          disabled: profilesLoading || importing || !selectedBookId,
          onChange: (event) => setProfileQuery(event.target.value),
        })),
      h('button', {
        type: 'submit', className: 'epubx-btn epubx-btn-primary epubx-search-submit',
        disabled: importing || !profileQuery.trim() || !selectedBookId,
      }, t('profiles.searchButton'))))

    if (profilesLoading) {
      parts.push(h('div', { key: 'loading', className: 'epubx-inline-loading', role: 'status' },
        h(ProgressBar, { label: t('progress.profiles') }), h('span', null, t('profiles.loading'))))
    }
    if (profilesError) {
      parts.push(h('div', { key: 'error', className: 'epubx-inline-error', role: 'alert' },
        h('span', null, errorText(t, profilesError)),
        h('button', { type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: refreshProfiles }, t('boot.retry'))))
    }
    if (profilesWarnings.length > 0) {
      parts.push(h('p', { key: 'warnings', className: 'epubx-note' }, t('profiles.warnings', { count: profilesWarnings.length })))
    }
    if (!profilesLoading && !profilesError && profiles.length === 0) {
      parts.push(renderPlaceholder('people',
        profileBookTitle ? t('profiles.emptyTitleForBook', { title: profileBookTitle }) : t('profiles.emptyTitle'),
        profileBookTitle ? t('profiles.emptyDescForBook', { title: profileBookTitle }) : t('profiles.emptyDesc'),
        'profiles-empty'))
    }
    if (profiles.length > 0 && hasProfileFilter) {
      if (visibleProfiles.length > 0) {
        parts.push(h('p', { key: 'filter-summary', className: 'epubx-search-summary' },
          t('profiles.filterSummary', { query: profileQuery.trim(), count: visibleProfiles.length, total: profiles.length })))
      } else {
        parts.push(renderPlaceholder('people',
          t('profiles.noMatchesTitle', { query: profileQuery.trim() }),
          t('profiles.noMatchesDesc'), 'profiles-no-matches'))
      }
    }
    if (visibleProfiles.length > 0) {
      parts.push(h('div', { key: 'profiles', className: 'epubx-profiles' },
        visibleProfiles.map((profile) => h(ProfileCard, {
          key: profile.id,
          profile,
          expanded: Boolean(expandedProfiles[profile.id]),
          onToggle: toggleProfile,
          onSearch: searchBookFromProfiles,
          onFilter: filterProfilesByTerm,
          t,
        }))))
    }
    return parts
  }

  function renderLocatePanel() {
    const parts = []
    parts.push(h('p', { key: 'desc', className: 'epubx-search-summary' }, t('locate.description')))
    parts.push(h('form', { key: 'form', className: 'epubx-locate-form', role: 'search', onSubmit: handleLocateSubmit },
      h('label', { className: 'epubx-visually-hidden', htmlFor: 'epubx-locate-input' }, t('locate.inputLabel')),
      h('textarea', {
        id: 'epubx-locate-input', className: 'epubx-locate-input', rows: 4, value: locateQuery,
        placeholder: t('locate.placeholder'), 'aria-label': t('locate.inputLabel'),
        spellCheck: false, autoComplete: 'off',
        disabled: locateSearching || importing || !selectedBookId,
        onChange: (event) => { setLocateQuery(event.target.value); if (locateError) setLocateError(null) },
        onKeyDown: (event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && !locateSearching && locateQuery.trim() && selectedBookId) {
            event.preventDefault()
            runLocate(locateQuery)
          }
        },
      }),
      h('div', { className: 'epubx-locate-actions' },
        h('span', { className: 'epubx-local-note' },
          h(Icon, { name: 'lock', size: 12 }), h('span', null, t('search.localOnly'))),
        h('button', {
          type: 'submit', className: 'epubx-btn epubx-btn-primary epubx-locate-submit',
          disabled: locateSearching || !locateQuery.trim() || !selectedBookId || importing,
        }, t('locate.button')))))

    if (locateSearching) {
      parts.push(h('div', { key: 'locate-searching', className: 'epubx-inline-loading', role: 'status' },
        h(ProgressBar, { label: t('progress.search') }), h('span', null, t('locate.searching'))))
    }
    if (locateError) {
      const indexIssue = locateError.code && String(locateError.code).startsWith('INDEX_')
      parts.push(h('div', { key: 'locate-error', className: 'epubx-inline-error', role: 'alert' },
        h('span', null, errorText(t, locateError)),
        indexIssue ? h('button', {
          type: 'button', className: 'epubx-btn epubx-btn-sm', onClick: rebuildIndex, disabled: rebuilding || bookLoading,
        }, rebuilding ? t('books.rebuilding') : t('books.rebuild')) : null))
    }
    if (!locateSearching && !locateError && !locateResults) {
      parts.push(renderPlaceholder('search', t('locate.hintTitle'), t('locate.hintDesc'), 'locate-hint'))
    }
    if (!locateSearching && locateResults) {
      if (locateResults.total === 0 || !Array.isArray(locateResults.hits) || locateResults.hits.length === 0) {
        parts.push(renderPlaceholder('search', t('locate.noHitsTitle'), t('locate.noHitsDesc'), 'locate-no-hits'))
      } else {
        const fullQuery = String(locateResults.query || '')
        const shortQuery = fullQuery.length > 44 ? `${fullQuery.slice(0, 44)}…` : fullQuery
        const shown = locateResults.hits.length
        let summary
        if (locateResults.approximate) {
          const coverage = Math.max(...locateResults.hits.map((item) => Number(item.coverage) || 0))
          summary = t('locate.summaryApprox', { total: formatNumber(locateResults.total), coverage })
        } else if (locateResults.mode === 'passage') {
          summary = t('locate.summaryPassage', { total: formatNumber(locateResults.total), shown })
        } else {
          summary = t('locate.summaryKeyword', { query: shortQuery, total: formatNumber(locateResults.total), shown })
        }
        parts.push(h('p', { key: 'locate-summary', className: 'epubx-search-summary' }, summary))
        parts.push(h('ol', { key: 'locate-hits', className: 'epubx-hits' },
          locateResults.hits.map((hit) => h(LocateHitCard, {
            key: hit.id,
            hit,
            active: currentHitId === hit.id,
            onOpen: openHit,
            t,
          }))))
      }
    }
    return parts
  }

  function renderReadingContextCard() {
    if (!state) return null
    const reading = normalizeReadingContext(state.readingContext)
    const activeBook = reading.activeBook
    const selectedIsActive = Boolean(activeBook && selectedBookId === activeBook.id)
    const chapterCount = activeBook ? activeBook.chapterCount : 0
    const children = []
    children.push(h('div', { key: 'head', className: 'epubx-context-head' },
      h('span', { className: 'epubx-context-title' }, h(Icon, { name: 'book', size: 13 }), t('context.title')),
      activeBook
        ? h('span', { className: 'epubx-context-badge' + (reading.progressChapter ? ' epubx-context-badge-limited' : '') },
          reading.progressChapter
            ? (reading.progressChapterLabel
              ? t('context.limitedBadgeLabel', { label: reading.progressChapterLabel })
              : t('context.limitedBadge', { chapter: reading.progressChapter }))
            : t('context.fullBadge'))
        : h('span', { className: 'epubx-context-badge epubx-context-badge-warn' }, t('context.unsetBadge'))))
    if (!activeBook) {
      children.push(h('p', { key: 'unset', className: 'epubx-context-desc' }, t('context.unsetDesc')))
    } else {
      children.push(h('p', { key: 'book', className: 'epubx-context-book', title: activeBook.title }, '《' + activeBook.title + '》'))
      children.push(h('p', { key: 'progress', className: 'epubx-context-desc' }, reading.progressChapter
        ? (reading.progressChapterLabel
          ? t('context.progressLimitedLabel', { label: reading.progressChapterLabel, chapter: reading.progressChapter, total: chapterCount })
          : t('context.progressLimited', { chapter: reading.progressChapter, total: chapterCount }))
        : t('context.progressFull', { total: chapterCount })))
    }
    const actionChildren = []
    if (selectedBookId) {
      const alreadyRemembered = selectedIsActive && reading.explicit
      actionChildren.push(h('button', {
        key: 'set-book', type: 'button', className: 'epubx-btn epubx-btn-sm',
        onClick: rememberCurrentBook, disabled: alreadyRemembered,
        title: alreadyRemembered ? t('context.alreadyCurrentTitle') : t('context.setBookTitle'),
      }, h(Icon, { name: alreadyRemembered ? 'check' : 'book', size: 13 }),
      alreadyRemembered ? t('context.currentBookButton') : t('context.setBookButton')))
    }
    actionChildren.push(h('span', { key: 'profile-note', className: 'epubx-context-note' }, t('context.profilesAlways')))
    children.push(h('div', { key: 'actions', className: 'epubx-context-actions' }, actionChildren))
    if (activeBook) {
      children.push(h('form', { key: 'progress-form', className: 'epubx-context-progress-form', onSubmit: saveReadingProgress },
        h('label', { className: 'epubx-context-progress-label', htmlFor: 'epubx-progress-chapter' }, t('context.progressLabel')),
        h('input', {
          key: activeBook.id + ':' + (reading.progressChapter || 0),
          id: 'epubx-progress-chapter', name: 'chapter', className: 'epubx-input epubx-progress-input',
          type: 'number', min: 1, max: chapterCount || undefined, step: 1,
          defaultValue: reading.progressChapter || 1, 'aria-label': t('context.progressInputAria'),
          disabled: !chapterCount,
        }),
        h('span', { className: 'epubx-context-progress-total' }, t('context.ofChapters', { total: chapterCount })),
        h('button', { type: 'submit', className: 'epubx-btn epubx-btn-sm', disabled: !chapterCount }, t('context.saveProgress'))))
      children.push(h('span', { key: 'progress-hint', className: 'epubx-context-note epubx-progress-hint', style: { display: 'block' } }, t('context.progressHint')))
      if (reading.progressChapter) {
        children.push(h('div', { key: 'clear-wrap', className: 'epubx-context-clear' },
          h('button', { type: 'button', className: 'epubx-btn epubx-btn-sm epubx-btn-ghost', onClick: clearReadingProgress }, t('context.clearProgress'))))
      }
    }
    return h('section', { className: 'epubx-context-card', 'aria-label': t('context.ariaLabel') }, children)
  }

  function renderWorkspace() {
    return h('div', {
      className: 'epubx-workspace',
      ref: workspaceRef,
      style: { '--epubx-side-width': `${sideWidth}px` },
    },
      h('aside', { className: 'epubx-side', 'aria-label': t('books.label') },
        renderBooksSection(),
        books.length > 0 ? renderReadingContextCard() : null,
        books.length > 0 ? h(React.Fragment, null,
          renderTabs(),
          renderAnalysisQueue(),
          h('div', {
            className: 'epubx-tabpanel', id: 'epubx-panel-search', role: 'tabpanel',
            'aria-labelledby': 'epubx-tab-search', hidden: activeTab !== 'search',
          }, renderSearchPanel()),
          h('div', {
            className: 'epubx-tabpanel', id: 'epubx-panel-profiles', role: 'tabpanel',
            'aria-labelledby': 'epubx-tab-profiles', hidden: activeTab !== 'profiles',
          }, renderProfilesPanel()),
          h('div', {
            className: 'epubx-tabpanel', id: 'epubx-panel-locate', role: 'tabpanel',
            'aria-labelledby': 'epubx-tab-locate', hidden: activeTab !== 'locate',
          }, renderLocatePanel())) : null),
      h('div', {
        className: 'epubx-splitter', role: 'separator', tabIndex: 0,
        'aria-label': t('layout.resizeAria'), 'aria-orientation': 'vertical',
        'aria-valuemin': SIDE_WIDTH_MIN, 'aria-valuemax': SIDE_WIDTH_MAX, 'aria-valuenow': Math.round(sideWidth),
        title: t('layout.resizeTitle'),
        onPointerDown: startSideDrag, onPointerMove: moveSideDrag, onPointerUp: endSideDrag,
        onPointerCancel: endSideDrag, onLostPointerCapture: endSideDrag,
        onDoubleClick: () => setSideWidth(SIDE_WIDTH_DEFAULT),
        onKeyDown: handleSplitterKeyDown,
      }, h('span', { className: 'epubx-splitter-grip', 'aria-hidden': true })),
      h(ReaderPane, {
        book: selectedBook,
        chapters,
        reader,
        loading: bookLoading || readerLoading,
        error: readerError,
        bookError,
        highlight,
        markRef,
        onSelectChapter: selectChapter,
        onRetryChapter: () => { if (selectedBookId && readerError) loadChapter(selectedBookId, readerError.chapterIndex) },
        onRetryBook: () => { if (selectedBookId) selectBook(selectedBookId) },
        t,
      }))
  }

  function renderNotices() {
    const banners = []
    if (state && state.configured && !state.rootExists) {
      banners.push(h(NoticeBanner, {
        key: 'root-missing', notice: { kind: 'error', text: t('warning.rootUnavailable') }, t,
      }))
    }
    if (state && state.configured && state.rootExists && !state.rootWritable) {
      banners.push(h(NoticeBanner, {
        key: 'root-readonly', notice: { kind: 'warn', text: t('warning.rootReadonly') }, t,
      }))
    }
    if (state && state.warnings && state.warnings.length > 0) {
      banners.push(h(NoticeBanner, {
        key: 'unrecognized', notice: { kind: 'warn', text: t('warning.unrecognizedFolders', { count: state.warnings.length }) }, t,
      }))
    }
    if (notice) {
      banners.push(h(NoticeBanner, { key: 'notice', notice, onDismiss: () => setNotice(null), t }))
    }
    if (banners.length === 0) return null
    return h('div', { className: 'epubx-notices' }, banners)
  }

  let bodyNode = null
  if (!state && bootLoading) {
    bodyNode = h('div', { className: 'epubx-center-state' },
      h('div', { className: 'epubx-center-card', role: 'status' },
        h(ProgressBar, { label: t('progress.boot') }),
        h('p', { className: 'epubx-center-desc' }, t('boot.loading'))))
  } else if (!state && bootError) {
    bodyNode = h('div', { className: 'epubx-center-state' },
      h('div', { className: 'epubx-center-card', role: 'alert' },
        h('h2', { className: 'epubx-center-title' }, t('boot.errorTitle')),
        h('p', { className: 'epubx-center-desc' }, errorText(t, bootError)),
        h('button', { type: 'button', className: 'epubx-btn', onClick: () => setBootNonce((value) => value + 1) }, t('boot.retry'))))
  } else if (state && (!state.configured || !state.rootExists)) {
    bodyNode = renderSetupCard()
  } else if (state) {
    bodyNode = h(React.Fragment, null,
      settingsOpen ? renderSettingsPanel() : null,
      renderWorkspace())
  }

  const showHeaderActions = Boolean(state && state.configured && state.rootExists)
  const importLabel = importing ? t('header.importing') : t('header.import')

  return h(React.Fragment, null,
    h('style', { key: 'epubx-style' }, CLIENT_STYLES),
    h('div', { className: 'epubx-page' },
      h('header', { className: 'epubx-header' },
        h('div', { className: 'epubx-titleblock' },
          h('div', { className: 'epubx-title-row' },
            h('h1', { className: 'epubx-title' }, t('page.title')),
            h('span', { className: 'epubx-badge' }, t('page.badge'))),
          h('p', { className: 'epubx-subtitle' }, t('page.subtitle'))),
        showHeaderActions ? h('div', { className: 'epubx-header-actions' },
          h('span', { className: 'epubx-rootpill', title: state.libraryRoot },
            h(Icon, { name: 'folder', size: 14 }),
            h('span', { className: 'epubx-rootpill-text' }, state.libraryRoot)),
          h('button', {
            type: 'button', className: 'epubx-btn', onClick: toggleSettings,
            'aria-expanded': settingsOpen ? 'true' : 'false',
          }, h(Icon, { name: 'settings', size: 15 }), t('header.changeLibrary')),
          h('button', {
            type: 'button', className: 'epubx-btn epubx-btn-primary', onClick: () => { if (fileInputRef.current) fileInputRef.current.click() },
            disabled: importing || !state.rootWritable,
          }, h(Icon, { name: importing ? 'refresh' : 'upload', size: 15 }), importLabel),
          h('input', {
            ref: fileInputRef, type: 'file', accept: '.epub,application/epub+zip',
            style: { display: 'none' }, tabIndex: -1, 'aria-hidden': 'true',
            onChange: handleFileChange,
          })) : null),
      importing ? h('div', { className: 'epubx-top-progress' }, h(ProgressBar, { label: t('progress.import') })) : null,
      renderNotices(),
      bodyNode))
}

function applyClient(ctx) {
  ctx.effect(
    () => ctx.locale.register(LOCALE_NS, { zh: DICT_ZH, en: DICT_EN }),
    'epub-character-search: locale dictionaries',
  )
  const t = ctx.locale.bind(LOCALE_NS)

  function openSearchPanel(intent) {
    pageIntentBus.publish(intent)
    try {
      const layout = typeof ctx.get === 'function' ? ctx.get('layout') : ctx.layout
      if (layout && typeof layout.selectPanel === 'function') layout.selectPanel(PANEL_ID)
    } catch {
      // The intent stays queued for the next time the panel mounts.
    }
  }

  // Leaving the page on unload only when this plugin owns the current panel.
  ctx.effect(() => () => {
    try {
      const layout = typeof ctx.get === 'function' ? ctx.get('layout') : undefined
      if (!layout || !layout.panelInfo || typeof layout.panelInfo.getSnapshot !== 'function') return
      if (layout.panelInfo.getSnapshot().activePanelId === PANEL_ID) layout.selectPanel(null)
    } catch {
      // Layout may already be tearing down; never block this plugin's unload.
    }
  }, 'epub-character-search: panel ownership')

  async function pickDirectory() {
    const workspace = typeof ctx.get === 'function' ? ctx.get('uiWorkspace') : undefined
    if (!workspace || typeof workspace.pickDirectory !== 'function') {
      throw new ApiError('PICKER_UNAVAILABLE', '')
    }
    return workspace.pickDirectory()
  }

  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: PANEL_ID,
    locale: LOCALE_NS,
    inject: () => ({ pickDirectory }),
  }, EpubSearchPage))

  ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
    name: 'tool.call.toolview',
    key: TOOL_NAME,
    locale: LOCALE_NS,
    inject: () => ({ openSearchPanel }),
  }, EpubLookupToolView))

  ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
    name: 'tool.call.toolview',
    key: READ_TOOL_NAME,
    locale: LOCALE_NS,
  }, EpubReadContextToolView))

  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: PANEL_ID,
    order: 20,
    locale: LOCALE_NS,
    label: () => t('nav.label'),
  }, PanelIcon))
}

// Chat-side custom views for the EPUB tools. They are appended to the same client module by scripts/build-client.py.
const TOOL_VIEW_STYLES = [
  '.epubx-toolcard { display: flex; flex-direction: column; gap: 7px; width: 100%; margin: 6px 0; padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 19px; text-align: left; box-sizing: border-box; }',
  '.epubx-toolcard * { box-sizing: border-box; }',
  '.epubx-toolcard-head { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px 10px; min-width: 0; }',
  '.epubx-toolcard-icon { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 8px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent); color: var(--dsw-alias-label-secondary); }',
  '.epubx-toolcard-heading { min-width: 0; flex: 1 1 220px; }',
  '.epubx-toolcard-title { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 7px; color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 600; line-height: 19px; }',
  '.epubx-toolcard-badge { display: inline-flex; flex: none; align-items: center; min-height: 19px; padding: 0 6px; border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent); color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 18px; font-weight: 500; white-space: nowrap; }',
  '.epubx-toolcard-badge-keywords { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent); color: var(--dsw-alias-label-primary); }',
  '.epubx-toolcard-badge-bypass { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 22%, transparent); color: var(--dsw-alias-label-primary); }',
  '.epubx-toolcard-dot { color: var(--dsw-alias-label-tertiary); font-size: 12px; font-weight: 400; }',
  '.epubx-toolcard-book { margin-top: 1px; overflow: hidden; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 17px; text-overflow: ellipsis; white-space: nowrap; }',
  '.epubx-toolcard-open { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 5px; min-height: 28px; margin-left: auto; padding: 0 10px; border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 70%, var(--dsw-alias-border-l2)); border-radius: 7px; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; line-height: 18px; font-weight: 500; white-space: nowrap; cursor: pointer; }',
  '.epubx-toolcard-open:hover { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, var(--dsw-alias-bg-layer-1)); border-color: var(--dsw-alias-brand-primary); }',
  '.epubx-toolcard-open:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }',
  '.epubx-toolcard-running, .epubx-toolcard-error, .epubx-toolcard-summary { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }',
  '.epubx-toolcard-error { color: var(--dsw-alias-state-error-primary); }',
  '.epubx-toolcard-hitline { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 6px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }',
  '.epubx-toolcard-hitline strong { color: var(--dsw-alias-label-primary); font-weight: 600; }',
  '.epubx-toolcard-sep { color: var(--dsw-alias-label-caption); }',
  '.epubx-toolcard-preview { display: -webkit-box; margin: 0; padding: 8px 10px; overflow: hidden; border-radius: 8px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent); color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 1.75; overflow-wrap: anywhere; white-space: pre-wrap; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }',
  '.epubx-toolcard-preview mark { padding: 1px 2px; border-radius: 3px; background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 38%, transparent); color: var(--dsw-alias-label-primary); font-weight: 600; }',
  '.epubx-toolcard-ranges { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; min-width: 0; }',
  '.epubx-toolcard-ranges-caption { color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 17px; }',
  '.epubx-toolcard-range { display: inline-flex; align-items: center; max-width: 100%; min-height: 21px; padding: 1px 7px; border-radius: 6px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent); color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 17px; overflow-wrap: anywhere; }',
  '.epubx-toolcard-range-primary { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent); color: var(--dsw-alias-label-primary); font-weight: 600; }',
  '.epubx-toolcard-range-more { color: var(--dsw-alias-label-tertiary); }',
  '.epubx-toolcard-notes { display: flex; flex-wrap: wrap; gap: 3px 10px; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 16px; }',
  '.epubx-toolcard-note { display: inline-flex; align-items: center; gap: 4px; }',
  '@media (max-width: 560px) { .epubx-toolcard-open { margin-left: 38px; } }',
].join('\n')

function toolViewArgs(block) {
  if (!block || typeof block !== 'object') return null
  const raw = block.call && typeof block.call.argsRaw === 'string'
    ? block.call.argsRaw
    : (typeof block.argsRaw === 'string' ? block.argsRaw : '')
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch { return null }
}

function toolViewText(block) {
  if (!block || !Array.isArray(block.content)) return ''
  return block.content
    .filter((item) => item && item.type === 'text' && typeof item.text === 'string')
    .map((item) => item.text)
    .join('\n')
}

function toolViewState(phase, block) {
  const isResult = phase === 'result' || Boolean(block && typeof block === 'object' && 'kind' in block)
  const failed = Boolean(isResult && block && (block.isError || (block.meta && block.meta.stopped)))
  const meta = isResult && block && block.meta && typeof block.meta === 'object' && !Array.isArray(block.meta) ? block.meta : null
  return { isResult, failed, meta }
}

function toolViewString(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : ''
}

/** Metadata is optional; accept finite numbers or numeric strings and ignore anything else. */
function toolViewNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const numeric = Number(value)
    if (Number.isFinite(numeric)) return numeric
  }
  return null
}

function toolViewErrorLine(block, t) {
  return toolViewText(block).split('\n').find((line) => line.trim()) || t('error.generic')
}

function ToolCardSeparator() {
  return h('span', { className: 'epubx-toolcard-sep', 'aria-hidden': true }, '·')
}

function EpubLookupToolView({ phase, block, t, openSearchPanel }) {
  const args = toolViewArgs(block) || {}
  const query = typeof args.query === 'string' ? args.query.trim() : ''
  const argKeywords = Array.isArray(args.keywords)
    ? args.keywords.map((item) => toolViewString(typeof item === 'string' ? item : '')).filter(Boolean)
    : []
  const shortQuery = (value, max = 44) => {
    const text = String(value || '')
    return text.length > max ? `${text.slice(0, max)}…` : text
  }
  const { isResult, failed, meta } = toolViewState(phase, block)
  const errorMessage = failed ? toolViewErrorLine(block, t) : ''
  const total = meta ? Number(meta.total) || 0 : 0
  const shown = meta ? Number(meta.shown) || 0 : 0
  const first = meta && meta.firstHit && typeof meta.firstHit === 'object' ? meta.firstHit : null
  const preview = first && first.preview && typeof first.preview === 'object' ? first.preview : null
  const hitTitle = first ? chapterDisplay(t, first.chapterNumber, first.chapterTitle, first.chapterLabel) : ''
  const isKeywordsMode = Boolean(meta && meta.mode === 'keywords')
  const metaKeywords = meta && Array.isArray(meta.keywords) ? meta.keywords.map((item) => toolViewString(item)).filter(Boolean) : []
  const shownKeywords = metaKeywords.length > 0 ? metaKeywords : (isKeywordsMode ? argKeywords : [])
  // Keyword mode cannot jump to one passage; honour openable=false from any mode too.
  const canOpen = Boolean(isResult && !failed && meta && meta.openable !== false && meta.bookId && meta.query && total > 0 && typeof openSearchPanel === 'function')
  function handleOpen() {
    if (!canOpen) return
    openSearchPanel({
      kind: meta.kind === 'character' ? 'character' : 'text',
      bookId: meta.bookId,
      query: meta.query,
      firstHit: first ? { chapterIndex: first.chapterIndex, start: first.start, end: first.end } : null,
    })
  }

  const title = t('tool.title')
  let badge = null
  let badgeClass = 'epubx-toolcard-badge'
  let bodyNodes = []
  if (!isResult) {
    const label = query
      ? t('tool.runningQuery', { query: shortQuery(query) })
      : argKeywords.length > 0
        ? t('tool.runningKeywords', { keywords: shortQuery(argKeywords.join('、')) })
        : t('tool.running')
    bodyNodes.push(h('div', { key: 'running', className: 'epubx-toolcard-running', role: 'status' }, label))
  } else if (failed) {
    bodyNodes.push(h('div', { key: 'error', className: 'epubx-toolcard-error', role: 'alert' }, errorMessage))
  } else if (meta) {
    const modeKey = isKeywordsMode ? 'tool.modeKeywords' : meta.mode === 'approximate' ? 'tool.modeApprox' : meta.kind === 'character' ? 'tool.modeCharacter' : 'tool.modeLocate'
    badge = t(modeKey)
    if (isKeywordsMode) badgeClass = 'epubx-toolcard-badge epubx-toolcard-badge-keywords'
    if (total === 0) {
      bodyNodes.push(h('div', { key: 'nohits', className: 'epubx-toolcard-summary' }, t('tool.noHits')))
    } else if (preview) {
      const hitLine = []
      if (shownKeywords.length > 0) {
        hitLine.push(h('span', { key: 'kw' }, t('tool.keywordsInline', { keywords: shortQuery(shownKeywords.join('、'), 70) })), h(ToolCardSeparator, { key: 's0' }))
      }
      if (meta.query) hitLine.push(h('span', { key: 'q' }, t('tool.hitQuery', { query: shortQuery(meta.query, 60) })), h(ToolCardSeparator, { key: 's1' }))
      hitLine.push(h('strong', { key: 'chapter' }, hitTitle))
      if (Number.isFinite(first.chapterChar)) {
        hitLine.push(h(ToolCardSeparator, { key: 's2' }))
        hitLine.push(h('span', { key: 'char' }, t('tool.charAt', { char: formatNumber(first.chapterChar) })))
      }
      hitLine.push(h(ToolCardSeparator, { key: 's3' }))
      hitLine.push(h('span', { key: 'count' }, t('tool.hitCount', { shown, total })))
      bodyNodes.push(h('div', { key: 'hitline', className: 'epubx-toolcard-hitline' }, hitLine))
      bodyNodes.push(h('p', { key: 'preview', className: 'epubx-toolcard-preview' },
        preview.beforeTruncated ? '…' : '',
        preview.before || '',
        h('mark', { key: 'match' }, preview.match || ''),
        preview.after || '',
        preview.afterTruncated ? '…' : ''))
    } else if (isKeywordsMode) {
      const keywordSummary = shownKeywords.length > 0 ? shownKeywords.join('、') : String(meta.query || query || '')
      bodyNodes.push(h('div', { key: 'summary', className: 'epubx-toolcard-summary' },
        t('tool.summaryKeywords', { title: meta.bookTitle || 'EPUB', mode: t(modeKey), keywords: shortQuery(keywordSummary, 90), shown, total })))
    } else {
      const fullQuery = String(meta.query || query || '')
      bodyNodes.push(h('div', { key: 'summary', className: 'epubx-toolcard-summary' },
        t('tool.summary', { title: meta.bookTitle || 'EPUB', mode: t(modeKey), query: shortQuery(fullQuery), shown, total })))
    }
    const notes = []
    if (meta.mode === 'approximate' && first && Number.isFinite(first.coverage)) {
      notes.push(h('span', { key: 'coverage', className: 'epubx-toolcard-note' }, t('locate.coverage', { percent: first.coverage })))
    }
    const progressLabel = toolViewString(meta.progressChapterLabel)
    if (progressLabel) {
      notes.push(h('span', { key: 'progress', className: 'epubx-toolcard-note' }, t('tool.limitNoteLabel', { label: progressLabel })))
    } else if (meta.progressChapter) {
      notes.push(h('span', { key: 'progress', className: 'epubx-toolcard-note' }, t('tool.limitNote', { chapter: meta.progressChapter })))
    }
    if (meta.progressBypassed === true) {
      notes.push(h('span', { key: 'bypass', className: 'epubx-toolcard-note' }, t('tool.read.progressBypassed')))
    }
    if (meta.clippedByProgress === true || (meta.chapterScope && meta.chapterScope.clippedByProgress === true)) {
      notes.push(h('span', { key: 'clipped', className: 'epubx-toolcard-note' }, t('tool.scopeClipped')))
    }
    if (Number(meta.savedProfileCount) > 0) {
      notes.push(h('span', { key: 'profiles', className: 'epubx-toolcard-note' }, t('tool.profileMatches', { count: meta.savedProfileCount })))
    }
    if (notes.length > 0) bodyNodes.push(h('div', { key: 'notes', className: 'epubx-toolcard-notes' }, notes))
  } else {
    bodyNodes.push(h('div', { key: 'summary', className: 'epubx-toolcard-summary' }, t('tool.running')))
  }

  return h(React.Fragment, null,
    h('style', { key: 'epubx-tool-style' }, TOOL_VIEW_STYLES),
    h('div', { className: 'epubx-toolcard', 'data-state': failed ? 'error' : isResult ? 'ok' : 'running' },
      h('div', { className: 'epubx-toolcard-head' },
        h('span', { className: 'epubx-toolcard-icon' }, h(Icon, { name: 'book', size: 15 })),
        h('div', { className: 'epubx-toolcard-heading' },
          h('div', { className: 'epubx-toolcard-title' }, title, badge ? h('span', { className: badgeClass }, badge) : null,
            !isResult ? h('span', { className: 'epubx-toolcard-dot' }, ` · ${t('tool.searching')}`) : null),
          meta && meta.bookTitle ? h('div', { className: 'epubx-toolcard-book', title: meta.bookTitle }, `《${meta.bookTitle}》`) : null),
        canOpen ? h('button', {
          type: 'button', className: 'epubx-toolcard-open', onClick: handleOpen,
          title: t('tool.openTitle'), 'aria-label': t('tool.openTitle'),
        }, t('tool.open'), h(Icon, { name: 'arrowUpRight', size: 13 })) : null),
      bodyNodes))
}

/**
 * Custom chat card for epub_read_context. It summarizes the reading plan
 * (primary unit, characters returned vs. budget, covered units, continuation)
 * and never repeats the returned source text, which can be thousands of
 * characters long. Every metadata field is optional and degrades gracefully.
 */
function EpubReadContextToolView({ phase, block, t }) {
  const args = toolViewArgs(block) || {}
  const { isResult, failed, meta } = toolViewState(phase, block)
  const errorMessage = failed ? toolViewErrorLine(block, t) : ''
  const title = t('tool.read.title')
  let badge = null
  let badgeClass = 'epubx-toolcard-badge'
  const bodyNodes = []

  if (!isResult) {
    const hasCursor = Boolean(toolViewString(args.cursor))
    bodyNodes.push(h('div', { key: 'running', className: 'epubx-toolcard-running', role: 'status' },
      hasCursor ? t('tool.read.runningCursor') : t('tool.read.running')))
  } else if (failed) {
    bodyNodes.push(h('div', { key: 'error', className: 'epubx-toolcard-error', role: 'alert' }, errorMessage))
  } else if (!meta) {
    bodyNodes.push(h('div', { key: 'nometa', className: 'epubx-toolcard-summary' }, t('tool.read.noMeta')))
  } else {
    badge = t('tool.read.badge')
    const rawChapters = Array.isArray(meta.chapters) ? meta.chapters.filter((item) => item && typeof item === 'object') : []
    const primaryIndex = toolViewNumber(meta.primaryChapterIndex)
    const primaryNumber = toolViewNumber(meta.primaryChapterNumber)
    let primaryLabel = toolViewString(meta.primaryChapterLabel)
    if (!primaryLabel && primaryIndex !== null) {
      const match = rawChapters.find((item) => toolViewNumber(item.chapterIndex) === primaryIndex && toolViewString(item.chapterLabel))
      if (match) primaryLabel = toolViewString(match.chapterLabel)
    }
    if (!primaryLabel && primaryNumber !== null) primaryLabel = unitOnlyLabel(t, primaryNumber)
    if (!primaryLabel) primaryLabel = t('tool.read.unknownChapter')

    const returnedChars = toolViewNumber(meta.returnedChars)
    const maxChars = toolViewNumber(meta.maxChars)
    const remainingAfterChars = toolViewNumber(meta.remainingAfterChars)
    const unreadBeforeChars = toolViewNumber(meta.unreadBeforeChars)
    const anchorStart = toolViewNumber(meta.anchorStart)
    const anchorEnd = toolViewNumber(meta.anchorEnd)
    const progressApplied = toolViewNumber(meta.progressApplied)
    const progressLabel = toolViewString(meta.progressAppliedLabel) || toolViewString(meta.progressChapterLabel)
    const hasMoreKnown = typeof meta.hasMore === 'boolean'
    const hasMore = meta.hasMore === true

    if (meta.progressBypassed === true) {
      badge = t('tool.read.badgeBypass')
      badgeClass = 'epubx-toolcard-badge epubx-toolcard-badge-bypass'
    }

    const hitLine = [h('strong', { key: 'chapter' }, primaryLabel)]
    if (returnedChars !== null && maxChars !== null) {
      hitLine.push(h(ToolCardSeparator, { key: 's1' }))
      hitLine.push(h('span', { key: 'budget' }, t('tool.read.budget', { returned: formatNumber(returnedChars), max: formatNumber(maxChars) })))
    } else if (returnedChars !== null) {
      hitLine.push(h(ToolCardSeparator, { key: 's1' }))
      hitLine.push(h('span', { key: 'budget' }, t('tool.read.returnedOnly', { returned: formatNumber(returnedChars) })))
    } else if (maxChars !== null) {
      hitLine.push(h(ToolCardSeparator, { key: 's1' }))
      hitLine.push(h('span', { key: 'budget' }, t('tool.read.maxOnly', { max: formatNumber(maxChars) })))
    }
    bodyNodes.push(h('div', { key: 'hitline', className: 'epubx-toolcard-hitline' }, hitLine))

    const rangeNodes = []
    for (let position = 0; position < rawChapters.length; position += 1) {
      const item = rawChapters[position]
      const chapterIndex = toolViewNumber(item.chapterIndex)
      const chapterNumber = toolViewNumber(item.chapterNumber)
      let label = toolViewString(item.chapterLabel)
      if (!label) {
        const resolvedNumber = chapterNumber !== null ? chapterNumber : chapterIndex !== null ? chapterIndex + 1 : null
        if (resolvedNumber !== null) label = unitOnlyLabel(t, resolvedNumber)
      }
      if (!label) continue
      const from = toolViewNumber(item.from)
      const to = toolViewNumber(item.to)
      const isPrimary = primaryIndex !== null && chapterIndex === primaryIndex
      const props = { key: `range-${position}`, className: 'epubx-toolcard-range' + (isPrimary ? ' epubx-toolcard-range-primary' : '') }
      if (from !== null && to !== null) props.title = t('tool.read.rangeTitle', { from: formatNumber(from), to: formatNumber(to) })
      rangeNodes.push(h('span', props, label))
    }
    if (rangeNodes.length > 0) {
      let visible = rangeNodes
      if (rangeNodes.length > 4) {
        visible = rangeNodes.slice(0, 3).concat([
          h('span', { key: 'range-gap', className: 'epubx-toolcard-range epubx-toolcard-range-more', 'aria-hidden': true }, '…'),
          rangeNodes[rangeNodes.length - 1],
        ])
      }
      bodyNodes.push(h('div', { key: 'ranges', className: 'epubx-toolcard-ranges' },
        [h('span', { key: 'caption', className: 'epubx-toolcard-ranges-caption' }, t('tool.read.rangeCaption', { count: rangeNodes.length }))].concat(visible)))
    }

    const notes = []
    if (hasMoreKnown) {
      notes.push(h('span', { key: 'more', className: 'epubx-toolcard-note' }, hasMore ? t('tool.read.hasMore') : t('tool.read.reachedEnd')))
    }
    if (remainingAfterChars !== null && remainingAfterChars > 0) {
      notes.push(h('span', { key: 'remaining', className: 'epubx-toolcard-note' }, t('tool.read.remaining', { chars: formatNumber(remainingAfterChars) })))
    }
    if (unreadBeforeChars !== null && unreadBeforeChars > 0) {
      notes.push(h('span', { key: 'unread', className: 'epubx-toolcard-note' }, t('tool.read.unreadBefore', { chars: formatNumber(unreadBeforeChars) })))
    }
    if (meta.progressBypassed === true) {
      notes.push(h('span', { key: 'bypass', className: 'epubx-toolcard-note' }, t('tool.read.progressBypassed')))
    } else if (progressLabel) {
      notes.push(h('span', { key: 'limit', className: 'epubx-toolcard-note' }, t('tool.read.limitNoteLabel', { label: progressLabel })))
    } else if (progressApplied !== null && progressApplied > 0) {
      notes.push(h('span', { key: 'limit', className: 'epubx-toolcard-note' }, t('tool.read.limitNote', { chapter: formatNumber(progressApplied) })))
    }
    if (meta.clippedByProgress === true) {
      notes.push(h('span', { key: 'clipped', className: 'epubx-toolcard-note' }, t('tool.read.clipped')))
    }
    if (anchorStart !== null && anchorEnd !== null) {
      notes.push(h('span', { key: 'anchor', className: 'epubx-toolcard-note' }, t('tool.read.anchor', { from: formatNumber(anchorStart), to: formatNumber(anchorEnd) })))
    }
    notes.push(h('span', { key: 'source', className: 'epubx-toolcard-note' }, t('tool.read.notExpanded')))
    bodyNodes.push(h('div', { key: 'notes', className: 'epubx-toolcard-notes' }, notes))
  }

  return h(React.Fragment, null,
    h('style', { key: 'epubx-tool-style' }, TOOL_VIEW_STYLES),
    h('div', { className: 'epubx-toolcard', 'data-state': failed ? 'error' : isResult ? 'ok' : 'running', 'data-tool': 'read-context' },
      h('div', { className: 'epubx-toolcard-head' },
        h('span', { className: 'epubx-toolcard-icon' }, h(Icon, { name: 'book', size: 15 })),
        h('div', { className: 'epubx-toolcard-heading' },
          h('div', { className: 'epubx-toolcard-title' }, title, badge ? h('span', { className: badgeClass }, badge) : null,
            !isResult ? h('span', { className: 'epubx-toolcard-dot' }, ` · ${t('tool.read.searching')}`) : null),
          meta && toolViewString(meta.bookTitle) ? h('div', { className: 'epubx-toolcard-book', title: meta.bookTitle }, `《${meta.bookTitle}》`) : null)),
      bodyNodes))
}


    return { inject: ['slots', 'layout', 'locale'], apply: applyClient }
  },
})
