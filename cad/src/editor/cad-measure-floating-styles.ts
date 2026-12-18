// Look shared by the two floating measure boxes (Conferência de Medidas, Tabela de Medidas). Each
// component adds it to its own `styles`, because component styles are scoped. Colours as in
// cad-sidebar-styles.ts: brand var(--mc-brand), accent var(--mc-accent-surface), text var(--mc-text), secondary var(--mc-text-secondary).
export const cadMeasureFloatingStyles = `
  :host { display: contents; }
  .floating {
    position: absolute; z-index: 20; display: flex; flex-direction: column; box-sizing: border-box;
    width: 430px; max-width: calc(100% - 24px); max-height: calc(100% - 24px); overflow: auto;
    padding: 10px 12px 12px; border-radius: 8px; background: var(--mc-surface); color: var(--mc-text);
    box-shadow: 0 4px 18px rgb(var(--mc-ink-rgb) / 0.22); font: 12px var(--mc-font-body);
  }
  .floating-head { display: flex; align-items: center; gap: 4px; min-height: 28px; cursor: grab; touch-action: none; user-select: none; }
  .floating-head:active { cursor: grabbing; }
  .floating-title { flex: 1 1 auto; margin: 0; font: 600 13px var(--mc-font-body); }
  .floating-icon {
    display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; width: 26px; height: 26px;
    padding: 0; border: 0; border-radius: 5px; background: transparent; color: var(--mc-text-secondary); cursor: pointer;
  }
  .floating-icon:hover, .floating-icon[aria-pressed='true'] { background: var(--mc-accent-surface); color: var(--mc-brand); }
  .floating-icon:focus-visible, .floating-button:focus-visible { outline: 2px solid var(--mc-brand); outline-offset: 1px; }
  .flip { transform: rotate(180deg); }
  .grid { display: grid; align-items: center; column-gap: 8px; }
  .badge {
    display: block; min-width: 0; padding: 5px 0; border-radius: 6px; color: #fff; font: 600 11px var(--mc-font-body); text-align: center;
  }
  .grid-head { margin-top: 10px; padding-bottom: 8px; border-bottom: 1px solid var(--mc-border-soft); }
  .cell { min-width: 0; padding: 7px 0; color: var(--mc-text-secondary); text-align: center; font-variant-numeric: tabular-nums; }
  .cell-label { display: flex; align-items: center; gap: 2px; text-align: left; overflow-wrap: anywhere; }
  .cell-label span { flex: 1 1 auto; min-width: 0; }
  .row-sum { border-top: 1px solid var(--mc-border-soft); font-weight: 600; }
  .row-sum .cell { color: var(--mc-text); }
  .value-input {
    width: 100%; min-width: 0; box-sizing: border-box; height: 26px; padding: 0 2px; border: 0; border-bottom: 1px solid var(--mc-border);
    background: transparent; color: var(--mc-text); font: 12px var(--mc-font-body); text-align: center;
  }
  .value-input:focus { border-bottom-color: var(--mc-brand); outline: none; }
  .value-input:read-only { border-bottom-color: transparent; color: var(--mc-text-secondary); }
  .floating-actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 8px; }
  .floating-button {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 14px; border: 0; border-radius: 6px;
    background: var(--mc-brand); color: #fff; font: 500 12px var(--mc-font-body); cursor: pointer;
  }
  .floating-button:hover:not(:disabled) { background: var(--mc-brand-hover-soft); }
  .floating-button:disabled { background: var(--mc-surface-alt); color: var(--mc-text-disabled); cursor: default; }
  .floating-button-soft { background: var(--mc-accent-surface); color: var(--mc-brand); padding: 0 10px; }
  .floating-button-soft:hover:not(:disabled) { background: var(--mc-accent-hover); }
  .floating-button-danger { background: #FBE3E3; color: #D14343; padding: 0 10px; }
  .floating-button-danger:hover:not(:disabled) { background: #F6CFCF; }
  .empty { margin: 8px 0 0; color: var(--mc-text-secondary); }
  @media (max-width: 767px) {
    .floating {
      left: 0 !important; right: 0 !important; top: auto !important; bottom: 0; width: auto; max-width: none;
      max-height: 60%; border-radius: 12px 12px 0 0;
    }
  }
`;
