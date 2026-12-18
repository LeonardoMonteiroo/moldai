import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CadIconComponent } from './cad-icon.component';
import { EditorStateService } from './editor-state.service';
import { CadCommandsService } from './cad-commands.service';
import { type CadTopbarButton, type CadTopbarButtonId, cadTopbarButtons, cadTopbarTooltip } from './cad-topbar-buttons';
import { cadTopbarMenuStyles, cadTopbarTooltipStyles } from './cad-topbar-styles';
import { cadTopbarBarStyles } from './cad-topbar-bar-styles';
import { CadTopbarSaveStateComponent } from './cad-topbar-save-state.component';
import { CadTopbarZoomComponent } from './cad-topbar-zoom.component';
import { CadShortcutsDialogComponent } from './cad-shortcuts-dialog.component';
import { CadPrintDialogComponent } from './cad-print-dialog.component';
import { cadShortcutFor } from './cad-shortcuts';
import { lockButtonLabel, lockButtonState } from './cad-panel-lock';
import { kindsRunByCadPage, runTopbarShortcut } from './cad-topbar-shortcut-runner';

/** Width of the "⋯" menu, to keep it on screen. */
const moreMenuWidth = 230;

/**
 * The editor's top bar: back to the list, the icon buttons, the molde's name (opens "Propriedades do
 * Molde"), the save state, the zoom list and the user menu. It also shows the pop-ups those open.
 */
@Component({
  selector: 'mc-cad-topbar',
  imports: [
    CadIconComponent,
    CadTopbarSaveStateComponent,
    CadTopbarZoomComponent,
    CadShortcutsDialogComponent,
    CadPrintDialogComponent,
  ],
  template: `
    <div class="cad-bar-left">

      @for (button of buttons; track button.id; let i = $index) {
        @if (i > 0 && buttons[i - 1].group !== button.group) {
          <span class="cad-bar-divider"></span>
        }
        <button type="button" class="cad-bar-button" [class.cad-bar-collapsible]="!button.keepOnPhone" [class.cad-bar-on]="isOn(button.id)"
          [disabled]="isDisabled(button.id)" [attr.data-cad-tip]="tooltip(button)" [attr.aria-label]="nameOf(button)"
          [attr.aria-pressed]="isToggle(button.id) ? isOn(button.id) : null" (click)="press(button.id, $event)">
          <mc-cad-icon [name]="iconOf(button)" [size]="16" />
        </button>
      }
      <button type="button" class="cad-bar-button cad-bar-more" data-cad-tip="Mais ações" aria-label="Mais ações" aria-haspopup="menu"
        [attr.aria-expanded]="moreLeft() !== null" (click)="openMore($event)">
        <mc-cad-icon name="more" [size]="16" />
      </button>
    </div>

    <div class="cad-bar-title">
      <span class="cad-bar-name-text">{{state.patternName()}}</span>
    </div>

    <div class="cad-bar-end">

      <mc-cad-topbar-save-state />
      <mc-cad-topbar-zoom class="cad-bar-zoom" />
      <button type="button" class="cad-bar-button" aria-label="Exportar PDF" data-cad-tip="Exportar PDF" (click)="commands.print()">PDF</button>
      <button class="cad-bar-button" aria-label="Exportar SVG" data-cad-tip="Exportar SVG" (click)="commands.downloadSvg()">SVG</button>
      <button type="button" class="cad-bar-button" aria-label="Exportar DXF" data-cad-tip="Exportar DXF" (click)="commands.downloadDxf()">DXF</button>
      <button class="cad-bar-button" aria-label="Atalhos" data-cad-tip="Atalhos" (click)="commands.openDialog.set('shortcuts')">?</button>
    </div>

    @if (moreLeft(); as left) {
      <div class="cad-menu-backdrop" (click)="moreLeft.set(null)"></div>
      <div class="cad-menu cad-bar-more-menu" role="menu" aria-label="Mais ações" [style.left.px]="left" (keydown.escape)="moreLeft.set(null)">
        @for (button of collapsibleButtons; track button.id) {
          <button type="button" role="menuitem" class="cad-menu-item" [class.cad-bar-menu-on]="isOn(button.id)" [disabled]="isDisabled(button.id)"
            (click)="pressFromMenu(button.id, $event)">
            <mc-cad-icon [name]="iconOf(button)" [size]="14" /><span class="cad-menu-label">{{ nameOf(button) }}</span>
            <span class="cad-menu-hint">{{ button.shortcut }}</span>
          </button>
        }
        <button type="button" role="menuitem" class="cad-menu-item" (click)="commands.fit(); moreLeft.set(null)">
          <mc-cad-icon name="fit" [size]="14" /><span class="cad-menu-label">Ajustar à tela</span><span class="cad-menu-hint">⌘ + 0</span>
        </button>
      </div>
    }
    @switch (commands.openDialog()) {
      @case ('shortcuts') {
        <mc-cad-shortcuts-dialog (closed)="commands.openDialog.set(null)" />
      }
      @case ('print') {
        <mc-cad-print-dialog (closed)="commands.openDialog.set(null)" />
      }
      @case ('help') {
        <mc-cad-shortcuts-dialog mode="help" (closed)="commands.openDialog.set(null)" />
      }
    }
  `,
  styles: [cadTopbarTooltipStyles, cadTopbarMenuStyles, cadTopbarBarStyles],
  host: {
    class: 'cad-topbar',
    '[class.cad-topbar-dark]': 'state.display.darkMode()',
    // Pop-ups live inside the bar, so the bar must sit above the table and the side panels while one is open.
    '[style.z-index]': 'overlayOpen() ? 30 : null',
    '(document:keydown)': 'onKeyDown($event)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadTopbarComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly commands = inject(CadCommandsService);
  protected readonly buttons = cadTopbarButtons;
  protected readonly collapsibleButtons = cadTopbarButtons.filter((button) => !button.keepOnPhone);

  /** Screen x of the open "⋯" menu, or null when closed. */
  protected readonly moreLeft = signal<number | null>(null);
  protected readonly overlayOpen = computed(
    () => this.moreLeft() !== null || this.commands.openDialog() !== null,
  );

  /** A panel is selected and not locked ("Travar"), so it can be changed. */
  private readonly editablePanel = computed(() => !!this.state.selectedPanel() && !this.state.selectedPanel()?.locked);
  private readonly hasPanels = computed(() => this.state.doc().panels.length > 0);

  /** The name of a button; the lock button reads "Travar" or "Destravar" by the selected panel. */
  protected nameOf(button: CadTopbarButton): string {
    return button.id === 'lock' ? lockButtonLabel(this.state.selectedPanel()) : button.label;
  }

  protected tooltip(button: CadTopbarButton): string {
    if (button.id === 'lock') return lockButtonLabel(this.state.selectedPanel());
    return cadTopbarTooltip(button);
  }

  protected iconOf(button: CadTopbarButton): string {
    return button.id === 'lock' && this.state.selectedPanel()?.locked ? 'lock' : button.icon;
  }

  protected isToggle(id: CadTopbarButtonId): boolean {
    return id === 'snap' || id === 'guides' || id === 'show-measures' || id === 'hide-points' || id === 'lock' || id === 'ghost' || id === 'rotate' || id === 'resize';
  }

  protected isOn(id: CadTopbarButtonId): boolean {
    const display = this.state.display;
    switch (id) {
      case 'snap':
        return display.snap();
      case 'guides':
        return display.guides();
      case 'show-measures':
        return display.showMeasures();
      case 'hide-points':
        return display.hidePoints();
      case 'lock':
        return !!this.state.selectedPanel()?.locked;
      case 'ghost':
        return display.ghostPanels() !== null;
      case 'rotate':
        return display.rotateMode();
      case 'resize':
        return display.resizeMode();
      default:
        return false;
    }
  }

  protected isDisabled(id: CadTopbarButtonId): boolean {
    switch (id) {
      case 'undo':
        return !this.state.canUndo();
      case 'redo':
        return !this.state.canRedo();
      case 'rotate':
      case 'resize':
        // Only need a selected panel: the modes just show handles and the angle field, they do not edit it.
        return !this.state.selectedPanel();
      case 'smooth-curves':
      case 'flip-vertical':
      case 'flip-horizontal':
        return !this.editablePanel();
      case 'lock':
        return !lockButtonState(this.state.selectedPanel()).enabled;
      case 'ghost':
        return !this.hasPanels() && this.state.display.ghostPanels() === null;
      case 'arrange':
      case 'print':
        return !this.hasPanels();
      case 'remove':
        return this.state.selection().kind === 'none' || !!this.state.selectedPanel()?.locked;
      default:
        return false;
    }
  }

  protected press(id: CadTopbarButtonId, event: Event): void {
    const display = this.state.display;
    const flip = (on: boolean) => !on;
    switch (id) {
      case 'zoom-in':
        return this.commands.zoomIn();
      case 'zoom-out':
        return this.commands.zoomOut();
      case 'undo':
        return this.state.undo();
      case 'redo':
        return this.state.redo();
      case 'snap':
        return display.snap.update(flip);
      case 'guides':
        return display.guides.update(flip);
      case 'show-measures':
        return display.showMeasures.update(flip);
      case 'hide-points':
        return display.hidePoints.update(flip);
      case 'smooth-curves':
        return this.commands.smoothCurves();
      case 'resize':
        return this.commands.toggleTransformMode('resize');
      case 'rotate':
        return this.commands.toggleTransformMode('rotate');
      case 'flip-vertical':
        return this.commands.flip('vertical');
      case 'flip-horizontal':
        return this.commands.flip('horizontal');
      case 'arrange':
        return this.commands.arrangePanels();
      case 'lock':
        return this.commands.toggleLock();
      case 'ghost':
        return this.commands.toggleGhost();
      case 'print':
        return this.commands.print();
      case 'remove':
        return this.commands.remove();
    }
  }

  protected pressFromMenu(id: CadTopbarButtonId, event: Event): void {
    this.moreLeft.set(null);
    this.press(id, event);
  }

  protected openMore(event: Event): void {
    this.moreLeft.set(this.leftOf(event, moreMenuWidth));
  }

  /** Shortcuts the editor page does not run itself (see cad-topbar-shortcut-runner.ts). */
  protected onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {

      this.moreLeft.set(null);
      this.commands.openDialog.set(null);
    }
    const target = event.target as HTMLElement | null;
    if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)) return;
    if (this.overlayOpen()) return;
    const action = cadShortcutFor(event);
    if (!action || kindsRunByCadPage.has(action.kind)) return;
    event.preventDefault();
    runTopbarShortcut(action, this.commands, this.state);
  }

  /** Left side of the clicked element, moved in so a box `width` px wide stays on screen. */
  private leftOf(event: Event, width: number): number {
    const element = event.currentTarget as HTMLElement | null;
    const left = element?.getBoundingClientRect().left ?? 8;
    return Math.max(4, Math.min(left, window.innerWidth - width - 4));
  }
}
