import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { CadIconComponent } from './cad-icon.component';
import { CadNumberFieldComponent } from './cad-number-field.component';
import { CadSidebarSwitchComponent } from './cad-sidebar-switch.component';
import { EditorStateService } from './editor-state.service';
import { downloadPdfs } from './cad-print-download';
import { type PrintPaperKind, type PrintSettings, defaultPrintSettings, selectedSizeIndices } from './cad-print-settings';
import { planPrint, planPrintFiles, printBlocker, renderPrintPdf } from './cad-print-render';
import { patternPdfFileName } from './pattern-export';
import { sizeLineColor } from './pattern-grading';

interface PaperOption {
  value: PrintPaperKind;
  label: string;
}

const paperOptions: PaperOption[] = [
  { value: 'a4', label: 'A4' },
  { value: 'a3', label: 'A3' },
  { value: 'letter', label: 'Carta' },
  { value: 'plotter', label: 'Plotter' },
  { value: 'custom', label: 'Customizar' },
  { value: 'total', label: 'Dimensões Totais' },
];

/** "Imprimir Molde" (⌘P and the printer in the top bar): chooses what and how to print, then downloads the PDF at 1:1. */
@Component({
  selector: 'mc-cad-print-dialog',
  imports: [CadIconComponent, CadNumberFieldComponent, CadSidebarSwitchComponent],
  template: `
    <div class="mc-dialog-layer">
      <div class="mc-dialog-backdrop" (click)="closed.emit()"></div>
      <div class="mc-dialog cad-printdlg" role="dialog" aria-modal="true" aria-labelledby="cad-printdlg-title" (keydown.escape)="closed.emit()">
        <button type="button" class="mc-dialog-close" title="Fechar" aria-label="Fechar" (click)="closed.emit()">
          <mc-cad-icon name="x" [size]="16" />
        </button>
        <h2 id="cad-printdlg-title" class="cad-printdlg-title">Imprimir Molde</h2>

        <div class="cad-printdlg-columns">
          <section class="cad-printdlg-col">
            <h3>Propriedades</h3>
            <p>Escolha as informações que você deseja imprimir no seu molde:</p>
            <div class="cad-printdlg-row"><mc-cad-icon name="clipboard" [size]="14" /><mc-cad-sidebar-switch label="Nome do molde" [checked]="settings().showName" (checkedChange)="patch({ showName: $event })" /></div>
            <div class="cad-printdlg-row"><mc-cad-icon name="text" [size]="14" /><mc-cad-sidebar-switch label="Textos do molde" [checked]="settings().showTexts" (checkedChange)="patch({ showTexts: $event })" /></div>
            <div class="cad-printdlg-row"><mc-cad-icon name="allowance" [size]="14" /><mc-cad-sidebar-switch label="Margem de costura" [checked]="settings().showSeamAllowance" (checkedChange)="patch({ showSeamAllowance: $event })" /><mc-cad-icon class="cad-printdlg-help" name="help" [size]="12" title="Desligada, imprime só a linha de costura, sem a margem." /></div>
            <div class="cad-printdlg-row"><mc-cad-icon name="duplicate" [size]="14" /><mc-cad-sidebar-switch label="Páginas em branco" [checked]="settings().blankPages" (checkedChange)="patch({ blankPages: $event })" /></div>
            <div class="cad-printdlg-row"><mc-cad-icon name="fit" [size]="14" /><mc-cad-sidebar-switch label="Linhas tracejadas" [checked]="settings().dashedLines" (checkedChange)="patch({ dashedLines: $event })" /><mc-cad-icon class="cad-printdlg-help" name="help" [size]="12" title="As linhas dos outros tamanhos saem tracejadas. A margem de costura sai sempre tracejada." /></div>
          </section>

          <section class="cad-printdlg-col">
            <h3>Tamanho</h3>
            <p>Configure o tamanho do papel:</p>
            <select class="cad-printdlg-select" aria-label="Tamanho do papel" [value]="settings().paper" (change)="patch({ paper: $any($event.target).value })">
              @for (option of paperOptions; track option.value) {
                <option [value]="option.value" [selected]="option.value === settings().paper">{{ option.label }}</option>
              }
            </select>
            @if (settings().paper === 'plotter') {
              <mc-cad-number-field class="cad-printdlg-size" label="Largura do Plotter" [value]="settings().plotterWidthCm" [min]="1" [step]="1" [stepper]="true" (valueChange)="patch({ plotterWidthCm: $event })" />
            }
            @if (settings().paper === 'custom') {
              <mc-cad-number-field class="cad-printdlg-size" label="Altura" [value]="settings().customHeightCm" [min]="1" [step]="1" [stepper]="true" (valueChange)="patch({ customHeightCm: $event })" />
              <mc-cad-number-field class="cad-printdlg-size" label="Largura" [value]="settings().customWidthCm" [min]="1" [step]="1" [stepper]="true" (valueChange)="patch({ customWidthCm: $event })" />
            }
          </section>

          <section class="cad-printdlg-col">
            @if (settings().paper !== 'total') {
              <h3>Margens</h3>
              <p>Configure margens e orientação da sua impressão:</p>
              <label class="cad-printdlg-check">
                <input type="checkbox" [checked]="settings().customMargins" (change)="patch({ customMargins: $any($event.target).checked })" />
                Customizar Margens
              </label>
              @if (settings().customMargins) {
                <mc-cad-number-field label="Superior" [value]="settings().margins.top" [min]="0" [step]="0.1" [stepper]="true" (valueChange)="patchMargin('top', $event)" />
                <mc-cad-number-field label="Direita" [value]="settings().margins.right" [min]="0" [step]="0.1" [stepper]="true" (valueChange)="patchMargin('right', $event)" />
                <mc-cad-number-field label="Inferior" [value]="settings().margins.bottom" [min]="0" [step]="0.1" [stepper]="true" (valueChange)="patchMargin('bottom', $event)" />
                <mc-cad-number-field label="Esquerda" [value]="settings().margins.left" [min]="0" [step]="0.1" [stepper]="true" (valueChange)="patchMargin('left', $event)" />
              }
              <hr class="cad-printdlg-rule" />
              <h3 class="cad-printdlg-subtitle">Orientação</h3>
              <div class="cad-printdlg-radios" role="radiogroup" aria-label="Orientação">
                <label class="cad-printdlg-check">
                  <input type="radio" name="orientation" value="landscape" [checked]="settings().orientation === 'landscape'" [disabled]="settings().paper === 'plotter'" (change)="patch({ orientation: 'landscape' })" />
                  Paisagem
                </label>
                <label class="cad-printdlg-check">
                  <input type="radio" name="orientation" value="portrait" [checked]="settings().orientation === 'portrait'" [disabled]="settings().paper === 'plotter'" (change)="patch({ orientation: 'portrait' })" />
                  Retrato
                </label>
              </div>
            }
          </section>

          <section class="cad-printdlg-col">
            <h3>Grades</h3>
            <p>Escolha um ou mais tamanhos do molde que deseja imprimir:</p>
            @if (sizeNames().length) {
              <mc-cad-sidebar-switch label="Selecionar todos" [checked]="allSizesSelected()" (checkedChange)="selectAllSizes($event)" />
              @for (name of sizeNames(); track $index) {
                <div class="cad-printdlg-size-row">
                  <span class="cad-printdlg-swatch" [style.background]="sizeColor($index)"></span>
                  <mc-cad-sidebar-switch [label]="name" [class.cad-printdlg-base]="$index === baseSize()" [checked]="isSizeSelected($index)" (checkedChange)="toggleSize($index, $event)" />
                </div>
              }
            }
            <div class="cad-printdlg-row">
              <mc-cad-sidebar-switch label="Exportar individualmente" [checked]="settings().individually" [disabled]="!selectedCount()" (checkedChange)="patch({ individually: $event })" />
              <mc-cad-icon class="cad-printdlg-help" name="help" [size]="12" title="Gera um arquivo PDF para cada tamanho escolhido." />
            </div>
            <div class="cad-printdlg-row">
              <mc-cad-sidebar-switch label="Incluir painéis sem grade" [checked]="settings().includeUngraded" (checkedChange)="patch({ includeUngraded: $event })" />
              <mc-cad-icon class="cad-printdlg-help" name="help" [size]="12" title="Painéis que não têm gradação saem uma vez, no tamanho base." />
            </div>
          </section>
        </div>

        <div class="cad-printdlg-footer">
          <button type="button" class="cad-printdlg-trouble" [attr.aria-expanded]="troubleOpen()" (click)="troubleOpen.set(!troubleOpen())">Problemas com impressão?</button>
          <span class="cad-printdlg-status" [class.cad-printdlg-status-error]="!!blocker()">{{ statusText() }}</span>
          <button type="button" class="cad-printdlg-print" [disabled]="!!blocker()" title="Gera um PDF em escala 1:1" (click)="print()">
            <mc-cad-icon name="print" [size]="16" />Imprimir
          </button>
        </div>
        @if (troubleOpen()) {
          <p class="cad-printdlg-tip">O PDF sai em escala 1:1. Ao imprimir, escolha "Tamanho real" ou "Escala 100%": ajustar à página deforma as medidas. Confira com a régua de uma página.</p>
        }
      </div>
    </div>
  `,
  styles: `
    .cad-printdlg { box-sizing: border-box; width: 816px; padding: 20px 18px 22px; font: 400 12px var(--mc-font-body); color: var(--mc-text); }
    .cad-printdlg-title { margin: 0 0 30px; padding-top: 8px; font-size: 20px; font-weight: 600; line-height: 26px; }
    .cad-printdlg-columns { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 13px; }
    .cad-printdlg-col h3 { margin: 0 0 8px; font-size: 13px; font-weight: 600; line-height: 18px; }
    .cad-printdlg-col p { margin: 0 0 8px; color: var(--mc-text-secondary); font-size: 11px; line-height: 15px; }
    .cad-printdlg-row { display: flex; align-items: center; gap: 8px; min-height: 28px; }
    .cad-printdlg-row mc-cad-sidebar-switch { flex: 1 1 auto; }
    .cad-printdlg-help { color: var(--mc-text-disabled); cursor: help; }
    .cad-printdlg-select {
      width: 100%; height: 36px; padding: 0 10px; border: 0; border-radius: 6px; background: var(--mc-surface-alt);
      color: var(--mc-text); font: 400 12px var(--mc-font-body);
    }
    .cad-printdlg-size { margin-top: 8px; }
    .cad-printdlg-check { display: flex; align-items: center; gap: 6px; min-height: 28px; cursor: pointer; }
    .cad-printdlg-check input { accent-color: var(--mc-brand); margin: 0; }
    .cad-printdlg-rule { margin: 12px 0; border: 0; border-top: 1px solid var(--mc-border); }
    .cad-printdlg-subtitle { margin-top: 0; }
    .cad-printdlg-radios { display: flex; gap: 16px; }
    .cad-printdlg-size-row { display: flex; align-items: center; gap: 8px; }
    .cad-printdlg-size-row mc-cad-sidebar-switch { flex: 1 1 auto; }
    .cad-printdlg-base { font-weight: 600; }
    .cad-printdlg-swatch { flex: 0 0 auto; width: 11px; height: 11px; border-radius: 2px; }
    .cad-printdlg-footer { display: flex; align-items: center; gap: 12px; margin-top: 14px; }
    .cad-printdlg-trouble { padding: 0; border: 0; background: transparent; color: var(--mc-text); font: 600 12px var(--mc-font-body); cursor: pointer; }
    .cad-printdlg-status { flex: 1 1 auto; text-align: right; color: var(--mc-text-secondary); font-size: 11px; }
    .cad-printdlg-status-error { color: #c0392b; }
    .cad-printdlg-print {
      display: inline-flex; align-items: center; gap: 8px; height: 32px; padding: 0 15px; border: 0; border-radius: 6px;
      background: var(--mc-surface-alt); color: var(--mc-text); font: 600 12px var(--mc-font-body); cursor: pointer;
    }
    .cad-printdlg-print:hover:not(:disabled) { background: var(--mc-accent-surface); }
    .cad-printdlg-print:disabled { color: var(--mc-text-disabled); cursor: default; }
    .cad-printdlg-tip { margin: 10px 0 0; color: var(--mc-text-secondary); font-size: 11px; line-height: 15px; }
    @media (max-width: 860px) {
      .cad-printdlg { width: 100%; }
      .cad-printdlg-columns { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: 20px; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadPrintDialogComponent {
  private readonly state = inject(EditorStateService);
  readonly closed = output<void>();

  protected readonly paperOptions = paperOptions;
  protected readonly settings = signal<PrintSettings>(defaultPrintSettings(this.state.doc()));
  protected readonly troubleOpen = signal(false);
  protected readonly sizeNames = computed(() => this.state.doc().sizes);
  protected readonly baseSize = computed(() => this.state.doc().baseSize);
  protected readonly selectedCount = computed(() => selectedSizeIndices(this.settings(), this.sizeNames().length).length);
  protected readonly allSizesSelected = computed(() => this.sizeNames().length > 0 && this.selectedCount() === this.sizeNames().length);
  protected readonly blocker = computed(() => printBlocker(this.state.doc(), this.settings(), this.state.printSheet()));
  protected readonly pageTotal = computed(() => (this.blocker() ? 0 : planPrint(this.state.doc(), this.settings(), this.state.printSheet()).tiles.length));
  protected readonly statusText = computed(() => this.blocker() ?? (this.pageTotal() === 1 ? '1 página' : `${this.pageTotal()} páginas`));

  protected patch(change: Partial<PrintSettings>): void {
    this.settings.update((current) => ({ ...current, ...change }));
  }

  protected patchMargin(side: keyof PrintSettings['margins'], value: number): void {
    this.settings.update((current) => ({ ...current, margins: { ...current.margins, [side]: value } }));
  }

  protected sizeColor(index: number): string {
    return sizeLineColor(this.state.doc(), index);
  }

  protected isSizeSelected(index: number): boolean {
    return this.settings().sizes.includes(index);
  }

  protected toggleSize(index: number, on: boolean): void {
    const others = this.settings().sizes.filter((i) => i !== index);
    this.patch({ sizes: on ? [...others, index] : others });
  }

  protected selectAllSizes(on: boolean): void {
    this.patch({ sizes: on ? this.sizeNames().map((_, i) => i) : [] });
  }

  protected print(): void {
    if (this.blocker()) return;
    const doc = this.state.doc();
    const area = this.state.printSheet();
    const title = this.state.patternName();
    const downloads = planPrintFiles(doc, this.settings()).flatMap((file) => {
      const pdf = renderPrintPdf(doc, file.settings, area, title);
      return pdf ? [{ fileName: patternPdfFileName(title, file.suffix), pdf }] : [];
    });
    downloadPdfs(downloads);
    if (downloads.length) window.moldaiCad.exported();
    this.closed.emit();
  }
}
