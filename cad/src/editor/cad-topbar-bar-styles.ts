// Layout of the top bar itself (cad-topbar.component.ts). Measured on the original at 1440px: 42px bar,
// 36 × 36 buttons 2px apart, a divider between groups, the name centred in the space left over.
// Below 1200px the buttons do not fit, so all but undo, redo and remove move into the "⋯" menu.
export const cadTopbarBarStyles = `
  :host { gap: 8px; padding: 0 5px 0 13px; background: var(--mc-surface); }
  :host(.cad-topbar-dark) { background: var(--mc-ed-dark-bar); border-bottom-color: var(--mc-ed-dark-bar-line); }

  .cad-bar-left { display: flex; flex: 0 0 auto; align-items: center; gap: 2px; min-width: 0; }
  .cad-bar-button {
    box-sizing: border-box;
    display: inline-flex;
    flex: 0 0 36px;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--mc-text-secondary);
    cursor: pointer;
  }
  .cad-bar-button:hover:not(:disabled) { background: var(--mc-surface-soft); }
  .cad-bar-button:disabled { color: var(--mc-border); cursor: default; }
  .cad-bar-button:focus-visible { outline: 2px solid var(--mc-brand); outline-offset: -2px; }
  .cad-bar-on, .cad-bar-on:hover:not(:disabled) { background: var(--mc-accent-surface); color: var(--mc-brand); }
  .cad-bar-logo { margin-right: 8px; color: var(--mc-brand); }
  .cad-bar-divider { flex: 0 0 1px; height: 20px; margin: 0 5px; background: var(--mc-border-soft); }
  .cad-bar-more { display: none; }
  .cad-bar-menu-on { color: var(--mc-brand); }
  .cad-bar-more-menu { top: 42px; width: 230px; max-height: calc(100vh - 52px); overflow-y: auto; }

  .cad-bar-title { display: flex; flex: 1 1 auto; justify-content: center; min-width: 0; }
  .cad-bar-name {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    height: 30px;
    padding: 0 8px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--mc-text-secondary);
    font: 400 13px var(--mc-font-body);
    cursor: pointer;
  }
  .cad-bar-name:hover { background: var(--mc-surface-soft); }
  .cad-bar-name-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cad-bar-name mc-cad-icon { flex: 0 0 auto; }

  .cad-bar-end { display: flex; flex: 0 0 auto; align-items: center; gap: 10px; }
  .cad-bar-zoom { margin-right: 35px; }
  .cad-bar-user {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 40px;
    padding: 0 10px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--mc-text);
    font: 400 12px var(--mc-font-body);
    cursor: pointer;
  }
  .cad-bar-user:hover { background: var(--mc-surface-soft); }
  .cad-bar-avatar {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--mc-brand);
    color: #fff;
    font-size: 11px;
    font-weight: 600;
  }

  :host(.cad-topbar-dark) .cad-bar-button:not(:disabled):not(.cad-bar-on),
  :host(.cad-topbar-dark) .cad-bar-name,
  :host(.cad-topbar-dark) .cad-bar-user { color: var(--mc-border); }
  :host(.cad-topbar-dark) .cad-bar-button:disabled { color: var(--mc-ed-dark-bar-disabled); }
  :host(.cad-topbar-dark) .cad-bar-button:hover:not(:disabled):not(.cad-bar-on),
  :host(.cad-topbar-dark) .cad-bar-name:hover,
  :host(.cad-topbar-dark) .cad-bar-user:hover { background: var(--mc-ed-dark-bar-line); }

  @media (max-width: 1199px) {
    .cad-bar-collapsible, .cad-bar-divider { display: none; }
    .cad-bar-more { display: inline-flex; }
    .cad-bar-zoom { margin-right: 0; }
  }
  @media (max-width: 575px) {
    :host { gap: 4px; padding: 0 4px; }
    .cad-bar-logo { margin-right: 0; }
    .cad-bar-zoom, .cad-bar-user-name, .cad-bar-user-chevron { display: none; }
    .cad-bar-end { gap: 2px; }
    .cad-bar-user { padding: 0 4px; }
  }
`;
