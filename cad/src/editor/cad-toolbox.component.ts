import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CadToolIconComponent } from './cad-tool-icon.component';
import { EditorStateService } from './editor-state.service';
import { type CadTool, type CadToolSection, isToolAvailable, moduleLockedNote, selectTool, toolGroups } from './cad-tools';

/** "Nome (Tecla)", or just the name for tools without a shortcut. */
export function toolTooltip(tool: CadTool): string {
  // A tool of a module the account lacks has no shortcut to show, only where it comes from.
  if (!isToolAvailable(tool.id)) return `${tool.label}. ${moduleLockedNote}`;
  return tool.key ? `${tool.label} (${tool.key})` : tool.label;
}

/**
 * Left tool panel. Compact (86px): two columns of icon buttons per section, with a tooltip on hover.
 * Expanded with ">>" (~190px): one row per tool with icon, name and shortcut key.
 * Sections (Construção, Modelagem, Gradação, Encaixe) collapse from their header.
 */
@Component({
  selector: 'mc-cad-toolbox',
  imports: [NgTemplateOutlet, CadToolIconComponent],
  template: `
    <button type="button" class="cad-toolbox-expand" [attr.aria-label]="expanded() ? 'Esconder nomes das ferramentas' : 'Mostrar nomes das ferramentas'"
      [attr.aria-expanded]="expanded()" (click)="state.display.toolboxExpanded.set(!expanded())">
      <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
        <path [attr.d]="expanded() ? 'M6 3L3 6l3 3M10 3L7 6l3 3' : 'M2 3l3 3-3 3M6 3l3 3-3 3'" />
      </svg>
    </button>
    <div class="cad-toolbox-grid cad-toolbox-select">
      <ng-container *ngTemplateOutlet="toolButton; context: { $implicit: select }" />
    </div>
    @for (group of groups; track group.section) {
      <button type="button" class="cad-section-header" [class.cad-section-open]="isOpen(group.section)" [attr.aria-expanded]="isOpen(group.section)"
        (click)="state.display.toggleSection(group.section)">
        @if (expanded()) {
          <mc-cad-tool-icon class="cad-section-icon" [name]="group.section" [size]="14" />
        }
        <span class="cad-section-title">{{ group.title }}</span>
        @if (expanded()) {
          <span class="cad-section-count">{{ group.tools.length }}</span>
        }
        <svg class="cad-section-chevron" viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
          <path [attr.d]="isOpen(group.section) ? 'M3 4.5l3 3 3-3' : 'M4.5 3l3 3-3 3'" />
        </svg>
      </button>
      <!-- Collapsed sections stay in the page: the phone strip shows every tool regardless. -->
      <div class="cad-toolbox-grid" [class.cad-toolbox-grid-collapsed]="!isOpen(group.section)">
        @for (tool of group.tools; track tool.id) {
          <ng-container *ngTemplateOutlet="toolButton; context: { $implicit: tool }" />
        }
      </div>
    }
    <ng-template #toolButton let-tool>
      <button type="button" class="cad-tool-button cad-toolbox-tool" [class.cad-tool-button-on]="state.tool() === tool.id"
        [class.cad-tool-button-locked]="!isAvailable(tool)" [attr.aria-disabled]="isAvailable(tool) ? null : true"
        [attr.aria-label]="tooltip(tool)" [attr.aria-pressed]="state.tool() === tool.id" [attr.data-tool-id]="tool.id"
        (click)="choose(tool)" (mouseenter)="showTip($event, tool)" (mouseleave)="hideTip()" (focus)="showTip($event, tool)" (blur)="hideTip()">
        <mc-cad-tool-icon [name]="tool.id" />
        @if (expanded()) {
          <span class="cad-toolbox-tool-name">{{ tool.label }}</span>
          <span class="cad-toolbox-tool-key">{{ isAvailable(tool) ? tool.key : '' }}</span>
        }
      </button>
    </ng-template>
    @if (tip(); as t) {
      <div class="cad-toolbox-tip" role="tooltip" [style.top.px]="t.top" [style.left.px]="t.left">{{ t.text }}</div>
    }
  `,
  host: { class: 'cad-toolbox', '[class.cad-toolbox-expanded]': 'expanded()', role: 'toolbar', 'aria-label': 'Ferramentas' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadToolboxComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly select = selectTool;
  protected readonly groups = toolGroups.filter(group => group.section !== 'marker');
  protected readonly expanded = this.state.display.toolboxExpanded;
  /** Tooltip position is fixed to the window, so the toolbox's scrolling never clips it. */
  protected readonly tip = signal<{ text: string; top: number; left: number } | null>(null);

  protected isOpen(section: CadToolSection): boolean {
    return !this.state.display.collapsedSections().has(section);
  }

  protected tooltip(tool: CadTool): string {
    return toolTooltip(tool);
  }

  /** False for the Encaixe tools: shown grey, a click does nothing (rule in cad-tools.ts). */
  protected isAvailable(tool: CadTool): boolean {
    return isToolAvailable(tool.id);
  }

  protected choose(tool: CadTool): void {
    if (!isToolAvailable(tool.id)) return;
    this.state.setTool(tool.id);
    this.hideTip();
  }

  protected showTip(event: Event, tool: CadTool): void {
    // The expanded toolbox already writes the name and key next to the icon, except for the note of a locked tool.
    if (this.expanded() && isToolAvailable(tool.id)) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.tip.set({ text: toolTooltip(tool), top: rect.top + rect.height / 2, left: rect.right + 6 });
  }

  protected hideTip(): void {
    this.tip.set(null);
  }
}
