import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CadIconComponent } from './cad-icon.component';
import { toolByKey } from './cad-tools';

interface ShortcutRow {
  /** Alternatives (joined by "ou"), each a combination of keys (joined by "+"). */
  keys: string[][];
  label: string;
}

interface ShortcutSection {
  title: string;
  rows: ShortcutRow[];
}

const cmd = (key: string): string[][] => [['⌘', key]];
const toolRow = (key: string): ShortcutRow => ({ keys: [[key]], label: toolByKey(key)?.label ?? key });

// The original's "Teclas de Atalho" list. The keys themselves are handled in cad-shortcuts.ts.
export const cadShortcutSections: readonly ShortcutSection[] = [
  {
    title: 'Atalhos para Ferramentas de Auxílio:',
    rows: [
      { keys: cmd('A'), label: 'Selecionar Tudo' },
      { keys: cmd('P'), label: 'Imprimir' },
      { keys: cmd('Z'), label: 'Desfazer' },
      { keys: cmd('Y'), label: 'Refazer' },
      { keys: cmd('+'), label: 'Ampliação do Zoom' },
      { keys: cmd('-'), label: 'Redução do Zoom' },
      { keys: cmd('0'), label: 'Centraliza a folha na melhor escala' },
      { keys: cmd('→'), label: 'Centraliza a folha no próximo painel' },
      { keys: cmd('←'), label: 'Centraliza a folha no painel anterior' },
      { keys: [['U']], label: 'Liga/Desliga o Imã.' },
      { keys: [['I']], label: 'Liga/Desliga as Guias' },
      { keys: [['G']], label: 'Ferramenta fantasma' },
      { keys: [['W']], label: 'Digitalização' },
      { keys: [['X']], label: 'Redefinir Perímetro' },
    ],
  },
  {
    title: 'Atalhos só funcionam quando houver algum objeto selecionado:',
    rows: [
      { keys: cmd('L'), label: 'Inverte os objetos horizontalmente' },
      { keys: [['Backspace'], ['Del']], label: 'Remover' },
      { keys: cmd('K'), label: 'Inverte os objetos verticalmente' },
    ],
  },
  {
    title: 'Atalhos que só funcionam durante o uso da ferramenta Selecionar:',
    rows: [
      { keys: cmd('X'), label: 'Recortar' },
      { keys: cmd('C'), label: 'Copiar' },
      { keys: cmd('V'), label: 'Colar' },
    ],
  },
  {
    title: 'Atalhos para Ferramentas de Construção:',
    rows: ['V', 'R', 'O', 'L', 'C', 'E', 'H', 'P', 'T', 'Y'].map(toolRow),
  },
];

/** "Teclas de Atalho" (user menu). In "help" mode ("Central de Ajuda") it opens with a short guide first. */
@Component({
  selector: 'mc-cad-shortcuts-dialog',
  imports: [CadIconComponent],
  template: `
    <div class="mc-dialog-layer">
      <div class="mc-dialog-backdrop" (click)="closed.emit()"></div>
      <section class="mc-dialog cad-keys" role="dialog" aria-modal="true" aria-labelledby="cad-keys-title" tabindex="-1" (keydown.escape)="closed.emit()">
        <button type="button" class="mc-dialog-close" title="Fechar" aria-label="Fechar" (click)="closed.emit()">
          <mc-cad-icon name="x" [size]="16" />
        </button>
        @if (mode() === 'help') {
          <h2 id="cad-keys-title" class="cad-keys-title">Central de Ajuda</h2>
          <div class="cad-keys-help">
            <p>Escolha uma ferramenta na coluna da esquerda: com a ferramenta ativa, "Precisa de Ajuda?" no painel da direita explica o que fazer.</p>
            <p>Clique num painel para ver e mudar as propriedades dele. Role a roda do mouse para mover a mesa; com ⌘ apertado (ou com dois dedos na tela) ela muda o zoom.</p>
            <p>O molde é salvo sozinho a cada alteração; o ícone verde no alto mostra quando está tudo salvo.</p>
          </div>
          <h3 class="cad-keys-subtitle">Teclas de Atalho</h3>
        } @else {
          <h2 id="cad-keys-title" class="cad-keys-title">Teclas de Atalho</h2>
        }
        @for (section of sections; track section.title) {
          <h4 class="cad-keys-section">{{ section.title }}</h4>
          <ul class="cad-keys-grid">
            @for (row of section.rows; track row.label) {
              <li class="cad-keys-row">
                <span class="cad-keys-combo">
                  @for (alternative of row.keys; track $index; let firstAlt = $first) {
                    @if (!firstAlt) {
                      <span class="cad-keys-joiner">ou</span>
                    }
                    @for (key of alternative; track $index; let firstKey = $first) {
                      @if (!firstKey) {
                        <span class="cad-keys-joiner">+</span>
                      }
                      <kbd>{{ key }}</kbd>
                    }
                  }
                </span>
                <span class="cad-keys-label">{{ row.label }}</span>
              </li>
            }
          </ul>
        }
      </section>
    </div>
  `,
  styles: `
    .cad-keys { box-sizing: border-box; width: 820px; padding: 24px 24px 18px; color: var(--mc-text); font: 400 12px var(--mc-font-body); outline: none; }
    .cad-keys-title { margin: 0 0 26px; font-size: 21px; font-weight: 600; line-height: 26px; }
    .cad-keys-subtitle { margin: 20px 0 0; font-size: 14px; font-weight: 600; }
    .cad-keys-help p { margin: 0 0 8px; line-height: 18px; color: var(--mc-text-secondary); }
    .cad-keys-section { margin: 0; padding: 18px 0 12px; border-top: 1px solid var(--mc-border-soft); font-size: 12px; font-weight: 600; }
    .cad-keys-section:first-of-type { padding-top: 0; border-top: 0; }
    .cad-keys-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px 12px; margin: 0 0 16px; padding: 0; list-style: none; }
    .cad-keys-row { display: flex; align-items: center; gap: 8px; min-height: 28px; }
    .cad-keys-combo { display: inline-flex; flex: 0 0 auto; justify-content: flex-end; align-items: center; gap: 4px; min-width: 63px; }
    .cad-keys-joiner { color: var(--mc-text-disabled); font-size: 10px; }
    kbd {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 22px;
      height: 22px;
      padding: 0 5px;
      border: 1px solid var(--mc-border);
      border-radius: 4px;
      background: var(--mc-surface-soft);
      color: var(--mc-text-secondary);
      font: 600 10px var(--mc-font-body);
    }
    .cad-keys-label { line-height: 15px; }
    @media (max-width: 767px) {
      .cad-keys-grid { grid-template-columns: 1fr; }
      .cad-keys-combo { min-width: 0; justify-content: flex-start; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadShortcutsDialogComponent {
  readonly mode = input<'shortcuts' | 'help'>('shortcuts');
  readonly closed = output<void>();
  protected readonly sections = cadShortcutSections;
}
