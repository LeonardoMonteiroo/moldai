// Shared look of the right sidebar's rows, selects and buttons. Each sidebar component adds this to
// its own `styles`, because component styles are scoped and the global cad.css is not ours to change.
// Colours: brand var(--mc-brand), accent var(--mc-accent-surface), header var(--mc-surface-soft), text var(--mc-text), secondary var(--mc-text-secondary), disabled var(--mc-text-disabled).

const selectChevron =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23716880' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")";

export const cadSidebarStyles = `
  .sb-row { display: flex; align-items: center; gap: 6px; min-width: 0; min-height: 30px; padding: 2px 0; }
  .sb-row + .sb-row { margin-top: 4px; }
  .sb-label { flex: 1 1 auto; min-width: 0; color: var(--mc-text); font: 12px/1.4 var(--mc-font-body); overflow-wrap: anywhere; }
  .sb-label-fixed { flex: 0 0 78px; }
  .sb-icon-button {
    display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto;
    width: 24px; height: 24px; padding: 0; border: 0; border-radius: 5px;
    background: transparent; color: var(--mc-text-secondary); cursor: pointer;
  }
  .sb-icon-button:hover:not(:disabled), .sb-icon-button[aria-pressed='true'] { background: var(--mc-accent-surface); color: var(--mc-brand); }
  .sb-icon-button:disabled { color: var(--mc-text-disabled); cursor: default; }
  .sb-icon-button:focus-visible, .sb-primary:focus-visible, .sb-select:focus-visible { outline: 2px solid var(--mc-brand); outline-offset: 1px; }
  .sb-select {
    flex: 0 0 auto; width: 108px; max-width: 100%; height: 34px; padding: 0 26px 0 12px;
    border: 0; border-radius: 6px; background: var(--mc-surface-soft) ${selectChevron} no-repeat right 10px center;
    color: var(--mc-text); font: 12px var(--mc-font-body); text-align: center; appearance: none; cursor: pointer;
  }
  .sb-select-narrow { width: 62px; font-size: 15px; }
  .sb-text-input {
    flex: 1 1 auto; min-width: 0; height: 26px; padding: 0 2px; border: 0; border-bottom: 1px solid var(--mc-border);
    background: transparent; color: var(--mc-text); font: 12px var(--mc-font-body); text-overflow: ellipsis;
  }
  .sb-text-input:focus { border-bottom-color: var(--mc-brand); outline: none; }
  .sb-primary {
    display: block; width: 100%; height: 26px; margin-top: 6px; padding: 0 8px; border: 0; border-radius: 6px;
    background: var(--mc-brand); color: #fff; font: 500 12px var(--mc-font-body); cursor: pointer;
  }
  .sb-primary:hover:not(:disabled) { background: var(--mc-brand-hover-soft); }
  .sb-primary:disabled { background: var(--mc-surface-alt); color: var(--mc-text-disabled); cursor: default; }
  .sb-secondary {
    display: block; width: 100%; height: 26px; margin-top: 6px; border: 1px solid var(--mc-border); border-radius: 6px;
    background: var(--mc-surface); color: var(--mc-text); font: 500 12px var(--mc-font-body); cursor: pointer;
  }
  .sb-secondary:hover:not(:disabled) { border-color: var(--mc-brand); color: var(--mc-brand); }
  .sb-secondary:disabled { color: var(--mc-text-disabled); cursor: default; }
  .sb-danger:hover:not(:disabled) { border-color: #EB5757; color: #EB5757; }
  .sb-hint { margin: 2px 0 0; color: var(--mc-text-secondary); font: 11px/1.45 var(--mc-font-body); }
  .sb-note { margin: 6px 0 0; color: var(--mc-brand); font: 11px/1.45 var(--mc-font-body); }
  .sb-error { margin: 6px 0 0; color: #EB5757; font: 11px/1.45 var(--mc-font-body); }
  .sb-stats { display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; margin: 2px 0 8px; font: 12px var(--mc-font-body); }
  .sb-stats dt { color: var(--mc-text-secondary); }
  .sb-stats dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }
`;
