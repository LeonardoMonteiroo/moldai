// Styles shared by the top bar's pieces (each component lists them in its `styles`, since component
// styles do not reach other components). Colours and sizes measured on the original at 1440px.

/** Dark grey tooltip under the element, from its `data-cad-tip` attribute. */
export const cadTopbarTooltipStyles = `
  [data-cad-tip] { position: relative; }
  [data-cad-tip]:hover::after,
  [data-cad-tip]:focus-visible::after {
    content: attr(data-cad-tip);
    position: absolute;
    top: calc(100% + 6px);
    left: 50%;
    z-index: 30;
    transform: translateX(-50%);
    padding: 5px 8px;
    border-radius: 4px;
    background: var(--mc-text-secondary);
    color: #fff;
    font: 400 12px/16px var(--mc-font-body);
    white-space: nowrap;
    pointer-events: none;
  }
  /* Next to the left edge of the screen: the tooltip starts at the element instead of centring. */
  [data-cad-tip-start]:hover::after,
  [data-cad-tip-start]:focus-visible::after { left: 0; transform: none; }
`;

/** White floating menu with 39px rows, as the user menu and the "⋯" menu. */
export const cadTopbarMenuStyles = `
  .cad-menu {
    position: fixed;
    z-index: 40;
    box-sizing: border-box;
    padding: 4px 0;
    border-radius: 6px;
    background: var(--mc-surface);
    box-shadow: 0 4px 18px rgb(var(--mc-ink-rgb) / 0.16);
    color: var(--mc-text);
    font: 400 12px var(--mc-font-body);
  }
  .cad-menu-backdrop { position: fixed; inset: 0; z-index: 39; }
  .cad-menu-item {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 10px;
    width: calc(100% - 8px);
    height: 39px;
    margin: 2px 4px;
    padding: 0 12px 0 14px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    text-decoration: none;
    cursor: pointer;
  }
  .cad-menu-item:hover:not(:disabled),
  .cad-menu-item-open { background: var(--mc-accent-surface); color: var(--mc-brand); }
  .cad-menu-item:disabled { color: var(--mc-border); cursor: default; }
  .cad-menu-item:focus-visible { outline: 2px solid var(--mc-brand); outline-offset: -2px; }
  .cad-menu-item mc-cad-icon { flex: 0 0 auto; color: var(--mc-text-secondary); }
  .cad-menu-item:disabled mc-cad-icon { color: var(--mc-border); }
  .cad-menu-label { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cad-menu-hint { flex: 0 0 auto; color: var(--mc-text-disabled); font-size: 10px; }
  .cad-menu-divider { height: 1px; margin: 4px 0; background: var(--mc-border-soft); }
`;
