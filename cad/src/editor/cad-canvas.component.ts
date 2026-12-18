import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterRenderEffect, computed, inject, output, signal, viewChild } from '@angular/core';
import { type Vec, distance, formatCm, mergeBounds } from './pattern-geometry';
import { cuttingOutline, panelTableBounds, toTable } from './pattern-model';
import { panelHandles, polygonPath } from './cad-render';
import { type CadPanelViewCache, cadPanelViews } from './cad-canvas-panel-view';
import { edgeMeasureMarks, printGridRects } from './cad-render-overlays';
import { type PanelPointMark, visiblePointMarks } from './cad-render-points';
import { panelIsClickable } from './cad-panel-lock';
import { CadCanvasPreviewComponent } from './cad-canvas-preview.component';
import { CadCanvasLinesComponent } from './cad-canvas-lines.component';
import { CadCanvasOverlaysComponent } from './cad-canvas-overlays.component';
import { CadRulerComponent } from './cad-ruler.component';
import { CadHit, CadPointerController } from './cad-pointer-controller';
import { cadMultiSelectionFor } from './cad-multi-selection';
import { EditorStateService } from './editor-state.service';
import { edgeTools } from './cad-tools';
import { boundsCornerHandles } from './cad-render-handles';
import { isPanGesture, wheelZoomFactor } from './cad-view-math';
import { CadCommandsService } from './cad-commands.service';
import { type CadContextAction, cadContextActions } from './cad-context-actions';
import { CadIconComponent } from './cad-icon.component';
import { CadSidebarIconComponent } from './cad-sidebar-icon.component';
import { CadToolIconComponent } from './cad-tool-icon.component';

/**
 * The cutting table: draws every panel and passes mouse, pen and touch input to the tools.
 * Shapes the pointer can grab carry data-kind / data-panel / data-index (read by hitOf).
 */
@Component({
  selector: 'mc-cad-canvas',
  imports: [CadCanvasOverlaysComponent, CadCanvasLinesComponent, CadCanvasPreviewComponent, CadRulerComponent, CadIconComponent, CadSidebarIconComponent, CadToolIconComponent],
  template: `
    <svg #surface class="cad-surface" tabindex="-1" [class.cad-panning]="spaceHeld()" [attr.data-tool]="state.tool()"
      (pointerdown)="onPointerDown($event)" (mousedown)="stopMiddleButtonAutoscroll($event)" (pointermove)="onPointerMove($event)" (pointerup)="onPointerUp($event)"
      (pointercancel)="onPointerUp($event)" (wheel)="onWheel($event)" (dblclick)="$event.preventDefault()" (contextmenu)="openContextMenu($event)">
      @if (state.grid()) {
        <defs>
          <pattern id="cad-grid-minor" patternUnits="userSpaceOnUse" [attr.width]="grid().minor" [attr.height]="grid().minor" [attr.x]="grid().x" [attr.y]="grid().y">
            <path [attr.d]="'M' + grid().minor + ' 0H0V' + grid().minor" class="cad-grid-minor" />
          </pattern>
          <pattern id="cad-grid-major" patternUnits="userSpaceOnUse" [attr.width]="grid().major" [attr.height]="grid().major" [attr.x]="grid().x" [attr.y]="grid().y">
            <rect [attr.width]="grid().major" [attr.height]="grid().major" fill="url(#cad-grid-minor)" />
            <path [attr.d]="'M' + grid().major + ' 0H0V' + grid().major" class="cad-grid-major" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#cad-grid-major)" />
      }
      <g [attr.transform]="transform()">
        @if (pointer.backgroundImage(); as img) {
          <image class="cad-background-image" [attr.href]="img.url" [attr.x]="img.x" [attr.y]="img.y"
            [attr.width]="img.width" [attr.height]="img.height" preserveAspectRatio="none" opacity="0.4" pointer-events="none" />
        }
        <g mcCadCanvasLines />
        <g mcCadCanvasOverlays layer="under" [scale]="scale()" [printSheets]="printSheets()" [guides]="guideBounds()" />
        @for (d of ghostPaths(); track $index) {
          <path class="cad-ghost" [attr.d]="d" />
        }
        @for (panel of panels(); track panel.id) {
          <g class="cad-panel" [class.cad-panel-selected]="panel.id === selectedId() || multiIds().includes(panel.id)" [class.cad-panel-locked]="panel.locked"
            data-kind="panel" [attr.data-panel]="panel.id" [attr.pointer-events]="panelIsClickable(panel) ? null : 'none'">
            <path class="cad-cut" [style.fill]="panel.locked || panel.id === selectedId() ? null : panel.fabric" [attr.d]="panel.marks.basePath" />
            @if (state.display.showAllowanceArea() && panel.marks.showSewLine) {
              <path class="cad-allowance-area" fill-rule="evenodd" [attr.d]="panel.marks.cutPath + panel.marks.sewPath" />
            }
            @for (size of panel.sizes; track size.sizeIndex) {
              <path class="cad-size-line" [attr.stroke]="size.color" [attr.d]="size.path" />
            }
            @if (panel.marks.lineStyles.allowance; as allowanceKind) {
              <path class="cad-allowance-line" [class.cad-allowance-dotted]="allowanceKind === 'dotted'" [attr.d]="panel.marks.cutPath" />
            }
            @if (panel.marks.fold; as fold) {
              <path class="cad-fold" [attr.d]="fold.path" />
              <text class="cad-fold-label" [attr.x]="fold.label.x" [attr.y]="fold.label.y" [attr.font-size]="px(10)"
                [attr.transform]="'rotate(' + fold.angle + ' ' + fold.label.x + ' ' + fold.label.y + ')'" [attr.dy]="px(-4)">DOBRA</text>
            }
            @for (d of panel.marks.edgePaths; track $index) {
              <path class="cad-edge-hit" [class.cad-edge-active]="edgeMode()" [attr.d]="d" [attr.stroke-width]="px(12)" data-kind="edge" [attr.data-panel]="panel.id" [attr.data-index]="$index" />
            }
            @for (layer of panel.notchLayers; track layer.sizeIndex) {
              @for (mark of layer.marks; track mark.index) {
                <g class="cad-notch-icon" [attr.data-kind]="layer.isBase ? 'notch' : null" [attr.data-panel]="layer.isBase ? panel.id : null"
                  [attr.data-index]="layer.isBase ? mark.index : null">
                  <path class="cad-notch" [style.stroke]="layer.color" [attr.d]="mark.path" />
                  @for (dot of mark.dots; track $index) {
                    <circle class="cad-notch-dot" [style.fill]="layer.color" [attr.cx]="dot.cx" [attr.cy]="dot.cy" [attr.r]="dot.r" />
                  }
                  @for (label of mark.labels; track $index) {
                    <text class="cad-notch-label" [style.fill]="layer.color" [attr.x]="label.x" [attr.y]="label.y" [attr.font-size]="label.fontSizeCm">{{ label.text }}</text>
                  }
                </g>
              }
            }
            <line class="cad-grain" [attr.x1]="panel.marks.grain.x1" [attr.y1]="panel.marks.grain.y1" [attr.x2]="panel.marks.grain.x2" [attr.y2]="panel.marks.grain.y2" />
            <path class="cad-grain-head" [attr.d]="arrowHead(panel.marks.grain)" />
            <text class="cad-label" [attr.font-size]="panel.label.fontSize" [attr.transform]="panel.labelTransform">
              @for (line of panel.label.lines; track $index) {
                <tspan [attr.x]="panel.label.x" [attr.y]="line.y">{{ line.text }}</tspan>
              }
            </text>
            @if (panel.locked) {
              <g class="cad-lock-badge" [attr.transform]="badgeTransform(panel.marks.cutBounds)">
                <rect x="-16" y="0" width="16" height="16" rx="3" />
                <path d="M-12 8h8v5h-8zM-10.5 8V6a2.5 2.5 0 0 1 5 0v2" />
              </g>
            }
          </g>
        }
        @if (selectedEdge(); as edge) {
          <path class="cad-edge-selected" [attr.d]="edge" />
        }
        @for (text of state.doc().texts; track text.id) {
          <text class="cad-text" [class.cad-text-selected]="text.id === selectedTextId()" [attr.x]="text.position.x" [attr.y]="text.position.y"
            [attr.font-size]="text.size" data-kind="text" [attr.data-text]="text.id">{{ text.text }}</text>
        }
        @for (panel of panels(); track panel.id) {
          @if (!panel.locked) {
            <!-- Esconder pontos hides only the hollow points inside curves; the corners stay. -->
            @for (p of shownPoints(panel.points); track p.index) {
              <rect class="cad-point" [class.cad-point-smooth]="p.smooth" [class.cad-point-of-selected]="panel.id === selectedId()" [class.cad-point-graded]="p.graded && gradeToolActive()"
                [class.cad-point-selected]="panel.id === selectedId() && p.index === selectedPointIndex()"
                [attr.x]="p.x - px(3.5)" [attr.y]="p.y - px(3.5)" [attr.width]="px(7)" [attr.height]="px(7)" />
              <rect class="cad-point-hit" [attr.x]="p.x - px(7)" [attr.y]="p.y - px(7)" [attr.width]="px(14)" [attr.height]="px(14)"
                data-kind="point" [attr.data-panel]="panel.id" [attr.data-index]="p.index" />
            }
          }
        }
        @if (curveHandles(); as h) {
          @for (c of h.controls; track $index) {
            @if (c) {
              <line class="cad-control-line" [attr.x1]="c.a.x" [attr.y1]="c.a.y" [attr.x2]="c.control.x" [attr.y2]="c.control.y" />
              <line class="cad-control-line" [attr.x1]="c.b.x" [attr.y1]="c.b.y" [attr.x2]="c.control.x" [attr.y2]="c.control.y" />
            }
          }
          @for (m of h.midpoints; track $index) {
            <rect class="cad-midpoint" [attr.x]="m.x - px(5)" [attr.y]="m.y - px(5)" [attr.width]="px(10)" [attr.height]="px(10)"
              [attr.rx]="px(2)" data-kind="midpoint" [attr.data-panel]="h.id" [attr.data-index]="$index" />
          }
        }
        <g mcCadCanvasPreview [preview]="pointer.preview()" [hoverPanelId]="pointer.hoverPanelId()" />
        <g mcCadCanvasOverlays layer="over" [scale]="scale()" [measures]="edgeMeasures()" [handles]="transformHandles()" />
        @if (pointer.shapePreview(); as s) {
          @if (s.shape === 'rectangle') {
            <rect class="cad-draft" [attr.x]="min(s.from.x, s.to.x)" [attr.y]="min(s.from.y, s.to.y)" [attr.width]="abs(s.to.x - s.from.x)" [attr.height]="abs(s.to.y - s.from.y)" />
          } @else {
            <ellipse class="cad-draft" [attr.cx]="(s.from.x + s.to.x) / 2" [attr.cy]="(s.from.y + s.to.y) / 2" [attr.rx]="abs(s.to.x - s.from.x) / 2" [attr.ry]="abs(s.to.y - s.from.y) / 2" />
          }
          <text class="cad-measure-label" [attr.x]="s.to.x" [attr.y]="s.to.y" [attr.font-size]="px(12)" [attr.dx]="px(8)" [attr.dy]="px(-8)">{{ size(s.from, s.to) }}</text>
        }
        @if (pointer.measure(); as m) {
          <line class="cad-measure" [attr.x1]="m.from.x" [attr.y1]="m.from.y" [attr.x2]="m.to.x" [attr.y2]="m.to.y" />
          <circle class="cad-draft-point" [attr.cx]="m.from.x" [attr.cy]="m.from.y" [attr.r]="px(4)" />
          <circle class="cad-draft-point" [attr.cx]="m.to.x" [attr.cy]="m.to.y" [attr.r]="px(4)" />
          <text class="cad-measure-label" [attr.x]="(m.from.x + m.to.x) / 2" [attr.y]="(m.from.y + m.to.y) / 2" [attr.font-size]="px(13)" [attr.dy]="px(-8)">{{ m.label ?? cm(m.from, m.to) }}</text>
        }
      </g>
    </svg>
    @if (contextMenu(); as menu) {
      <div #contextPopup class="cad-context-menu" role="menu" [attr.aria-label]="menu.label" (keydown)="onContextKey($event)"
        (contextmenu)="$event.preventDefault()" (focusout)="onContextFocusOut($event)">
        <div class="cad-context-title" aria-hidden="true">{{ menu.label }}</div>
        @for (action of menu.actions; track action.label) {
          <button type="button" role="menuitem" tabindex="-1" (click)="runContextAction(action)">
            @switch (action.icon.kind) {
              @case ('tool') { <mc-cad-tool-icon [name]="action.icon.name" [size]="16" /> }
              @case ('sidebar') { <mc-cad-sidebar-icon [name]="action.icon.name" [size]="16" /> }
              @default { <mc-cad-icon [name]="action.icon.name" [size]="16" /> }
            }
            <span>{{ action.label }}</span>
          </button>
        }
      </div>
    }
    @if (state.display.rulers()) {
      <mc-cad-ruler orientation="top" [scale]="scale()" [offsetPx]="state.view().x" [lengthPx]="viewport().width" [cursorPx]="cursorScreen()?.x ?? null" />
      <mc-cad-ruler orientation="left" [scale]="scale()" [offsetPx]="state.view().y" [lengthPx]="viewport().height" [cursorPx]="cursorScreen()?.y ?? null" />
      <div class="cad-ruler-corner" aria-hidden="true"></div>
    }
    @if (pointer.cursor(); as c) {
      <div class="cad-coordinates" aria-hidden="true">x {{ c.x.toFixed(1) }} · y {{ c.y.toFixed(1) }} cm</div>
    }
  `,
  host: {
    class: 'cad-canvas',
    '[class.cad-canvas-rulers]': 'state.display.rulers()',
    '(document:pointerdown)': 'closeContextOutside($event)',
    '(window:resize)': 'contextMenu.set(null)',
    '(document:keydown.space)': 'holdSpace($event, true)',
    '(document:keyup.space)': 'holdSpace($event, false)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadCanvasComponent implements AfterViewInit, OnDestroy {
  protected readonly state = inject(EditorStateService);
  private readonly commands = inject(CadCommandsService);
  readonly pointer = new CadPointerController(this.state);
  readonly showProperties = output<void>();
  private readonly surface = viewChild.required<ElementRef<SVGSVGElement>>('surface');
  private readonly contextPopup = viewChild<ElementRef<HTMLDivElement>>('contextPopup');
  protected readonly contextMenu = signal<(NonNullable<ReturnType<typeof cadContextActions>> & { at: Vec; doc: ReturnType<EditorStateService['doc']> }) | null>(null);
  private resizeObserver: ResizeObserver | undefined;
  private fittedOnce = false;
  private readonly panelViewCache: CadPanelViewCache = new WeakMap();
  readonly viewport = signal({ width: 0, height: 0 });
  protected readonly spaceHeld = signal(false);

  constructor() {
    afterRenderEffect(() => {
      const menu = this.contextMenu();
      const popup = this.contextPopup()?.nativeElement;
      if (!menu || !popup) return;
      const { width, height } = popup.getBoundingClientRect();
      popup.style.left = `${Math.max(8, Math.min(menu.at.x, window.innerWidth - width - 8))}px`;
      popup.style.top = `${Math.max(8, Math.min(menu.at.y, window.innerHeight - height - 8))}px`;
      popup.scrollTop = 0;
      popup.querySelector('button')?.focus({ preventScroll: true });
    });
  }

  protected readonly scale = computed(() => this.state.view().scale);
  protected readonly transform = computed(() => {
    const v = this.state.view();
    return `translate(${v.x} ${v.y}) scale(${v.scale})`;
  });
  protected readonly panels = computed(() =>
    cadPanelViews(
      this.state.doc(),
      {
        hideGrades: this.state.display.hideGrades(),
        showFabricColor: this.state.display.showFabricColor(),
        patternName: this.state.patternName(),
      },
      this.panelViewCache,
    ),
  );
  /** Panels picked together with Shift + clique (Agrupar Gradação), drawn as selected. */
  protected readonly multiIds = computed(() => cadMultiSelectionFor(this.state).panelIds());
  /** Graded points turn red only while a grading tool is on; the original draws every corner grey otherwise. */
  protected readonly gradeToolActive = computed(() => this.state.tool() === 'grade' || this.state.tool() === 'copyGrade');
  protected readonly selectedId = computed(() => this.state.selectedPanel()?.id ?? null);
  private readonly selectedView = computed(() => this.panels().find((p) => p.id === this.selectedId()) ?? null);
  protected readonly selectedTextId = computed(() => {
    const s = this.state.selection();
    return s.kind === 'text' ? s.textId : null;
  });
  protected readonly selectedPointIndex = computed(() => {
    const s = this.state.selection();
    return s.kind === 'point' ? s.index : -1;
  });
  protected readonly selectedEdge = computed(() => {
    const s = this.state.selection();
    if (s.kind !== 'edge') return null;
    return this.panels().find((p) => p.id === s.panelId)?.marks.edgePaths[s.edge] ?? null;
  });
  protected readonly edgeMode = computed(() => edgeTools.has(this.state.tool()));
  /** Curve tool: the middle of each edge (drag to bend) and the control lines of the selected panel. */
  protected readonly curveHandles = computed(() => {
    const panel = this.state.selectedPanel();
    if (!panel || panel.hidden || panel.locked || this.state.tool() !== 'curve') return null;
    return { id: panel.id, ...panelHandles(panel) };
  });
  protected readonly draftPoints = computed(() => {
    const points = [...this.pointer.draft()];
    const cursor = this.pointer.cursor();
    if (cursor && this.state.tool() === 'line') points.push(cursor);
    return points.map((p) => `${p.x},${p.y}`).join(' ');
  });
  /** Grid spacing on screen: 1 cm squares inside 10 cm squares, coarser when zoomed out. */
  protected readonly grid = computed(() => {
    const { scale, x, y } = this.state.view();
    const minorCm = scale >= 12 ? 1 : scale >= 3 ? 5 : 10;
    return { minor: minorCm * scale, major: minorCm * 10 * scale, x, y };
  });
  /** "Fotografar Painéis na Tela": the snapshot's cutting lines, faded behind the current panels. */
  protected readonly ghostPaths = computed(() =>
    (this.state.display.ghostPanels() ?? []).filter((p) => !p.hidden).map((p) => polygonPath(toTable(p, cuttingOutline(p)))),
  );
  /** Yellow corner squares on the selected panel while Rotacionar or Redimensionar is on. */
  protected readonly transformHandles = computed(() => {
    const panel = this.state.selectedPanel();
    const on = this.state.display.rotateMode() || this.state.display.resizeMode();
    return on && panel && !panel.hidden ? boundsCornerHandles(panelTableBounds(panel)) : [];
  });
  protected readonly printSheets = computed(() => {
    if (!this.state.display.printGrid()) return [];
    const { width, height } = this.state.printSheet();
    return printGridRects(mergeBounds(this.panels().map((p) => p.marks.cutBounds)), width, height);
  });
  protected readonly guideBounds = computed(() => (this.state.display.guides() ? (this.selectedView()?.marks.cutBounds ?? null) : null));
  protected readonly edgeMeasures = computed(() => {
    const panel = this.state.selectedPanel();
    return this.state.display.showMeasures() && panel && !panel.hidden ? edgeMeasureMarks(panel) : [];
  });
  /** Pointer position in canvas pixels, for the marker on the rulers. */
  protected readonly cursorScreen = computed(() => {
    const c = this.pointer.cursor();
    if (!c) return null;
    const { scale, x, y } = this.state.view();
    return { x: x + c.x * scale, y: y + c.y * scale };
  });

  ngAfterViewInit(): void {
    const element = this.surface().nativeElement;
    this.resizeObserver = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      this.viewport.set({ width, height });
      // Waits for a usable size: while the page lays out, the table can briefly be a few pixels tall.
      if (!this.fittedOnce && width > 120 && height > 120) {
        this.fittedOnce = true;
        if (this.state.doc().panels.length) this.state.showAtRealSize();
      }
    });
    this.resizeObserver.observe(element);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  /** A length of `n` screen pixels, in table centimetres (for handles and labels that keep their size). */
  protected px(n: number): number {
    return n / this.state.view().scale;
  }

  /** Open arrow head at the end (x2, y2) of the grain line, 8 screen pixels long. */
  protected arrowHead(line: { x1: number; y1: number; x2: number; y2: number }): string {
    const size = this.px(8);
    const length = Math.hypot(line.x2 - line.x1, line.y2 - line.y1) || 1;
    const ux = (line.x2 - line.x1) / length;
    const uy = (line.y2 - line.y1) / length;
    const wing = size * 0.5;
    return `M${line.x2 - ux * size - uy * wing} ${line.y2 - uy * size + ux * wing}L${line.x2} ${line.y2}L${line.x2 - ux * size + uy * wing} ${line.y2 - uy * size - ux * wing}`;
  }

  /** The lock badge sits inside the top-right corner of the panel and keeps its screen size. */
  protected badgeTransform(b: { maxX: number; minY: number }): string {
    return `translate(${b.maxX - this.px(4)} ${b.minY + this.px(4)}) scale(${this.px(1)})`;
  }

  /** A locked panel is skipped by hit-testing: clicking it selects nothing (see cad-panel-lock.ts). */
  protected readonly panelIsClickable = panelIsClickable;

  protected shownPoints(points: PanelPointMark[]): PanelPointMark[] {
    return visiblePointMarks(points, this.state.display.hidePoints());
  }

  protected min = Math.min;
  protected abs = Math.abs;

  protected cm(a: Vec, b: Vec): string {
    return formatCm(distance(a, b));
  }

  protected size(a: Vec, b: Vec): string {
    return `${formatCm(Math.abs(b.x - a.x))} × ${formatCm(Math.abs(b.y - a.y))}`;
  }

  protected holdSpace(event: Event, held: boolean): void {
    const target = event.target as HTMLElement | null;
    if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.closest('[role="menu"]'))) return;
    event.preventDefault();
    this.spaceHeld.set(held);
  }

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 && event.button !== 1) return;
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
    this.pointer.down(this.local(event), this.hitOf(event), {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      button: event.button,
      spaceHeld: isPanGesture(event.button, this.spaceHeld()),
      detail: event.detail,
    });
  }

  protected onPointerMove(event: PointerEvent): void {
    this.pointer.move(this.local(event), { pointerId: event.pointerId, pointerType: event.pointerType });
  }

  protected onPointerUp(event: PointerEvent): void {
    if (event.button > 1) return;
    this.pointer.up({ pointerId: event.pointerId, pointerType: event.pointerType });
  }

  protected onWheel(event: WheelEvent): void {
    event.preventDefault();
    this.contextMenu.set(null);
    // The wheel zooms around the pointer (the page never scrolls); pinch on a trackpad arrives with Ctrl.
    this.state.zoomAt(wheelZoomFactor(event.deltaY, event.deltaMode, event.ctrlKey), this.local(event));
  }

  /** Without this the browser starts its auto-scroll circle on a middle click, which we use to pan. */
  protected stopMiddleButtonAutoscroll(event: MouseEvent): void {
    if (event.button === 1) event.preventDefault();
  }

  protected openContextMenu(event: MouseEvent): void {
    if ((event.target as Element).closest('input')) return;
    event.preventDefault();
    const doc = this.state.doc();
    const menu = cadContextActions(this.pointer, this.commands, this.hitOf(event), this.state.toWorld(this.local(event)), () => this.showProperties.emit());
    if (menu) {
      cadMultiSelectionFor(this.state).clear();
      this.state.selection.set(menu.selection);
    }
    this.contextMenu.set(menu ? { ...menu, doc, at: { x: event.clientX, y: event.clientY } } : null);
  }

  protected runContextAction(action: CadContextAction): void {
    const menu = this.contextMenu();
    this.dismissContextMenu();
    if (menu?.doc !== this.state.doc()) return;
    this.state.selection.set(menu.selection);
    action.run();
  }

  protected closeContextOutside(event: PointerEvent): void {
    if (this.contextMenu() && !this.contextPopup()?.nativeElement.contains(event.target as Node)) this.contextMenu.set(null);
  }

  protected onContextFocusOut(event: FocusEvent): void {
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) this.contextMenu.set(null);
  }

  protected onContextKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.dismissContextMenu();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const items = Array.from((event.currentTarget as HTMLElement).querySelectorAll('button'));
    const current = items.indexOf(event.target as HTMLButtonElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
      : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
  }

  private dismissContextMenu(): void {
    this.contextMenu.set(null);
    this.surface().nativeElement.focus({ preventScroll: true });
  }

  private local(event: MouseEvent): Vec {
    const rect = this.surface().nativeElement.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private hitOf(event: Event): CadHit {
    const target = (event.target as Element | null)?.closest?.('[data-kind]');
    if (!target) return { kind: 'empty' };
    const index = target.getAttribute('data-index');
    return {
      kind: target.getAttribute('data-kind') as CadHit['kind'],
      panelId: target.getAttribute('data-panel') ?? undefined,
      textId: target.getAttribute('data-text') ?? undefined,
      index: index === null ? undefined : Number(index),
    };
  }
}
