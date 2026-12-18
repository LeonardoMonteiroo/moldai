// Unir Painéis, in-progress state shared by the pointer tool (cad-pointer-join.ts) and the sidebar
// (cad-tool-options-join.component.ts): the seams picked so far and the way back to the canvas
// (preview, commit). It lives in CadToolSettings so both sides reach it through `state.settings`.
import { signal } from '@angular/core';
import type { CadPointerContext } from './cad-pointer-context';
import { commitPanelChange } from './cad-pointer-context';
import { type JoinAlignment, type JoinPlan, emptyJoinPlan, joinReport, placeSecondPanel, resolveCompleteJoin, seamDirection } from './tool-join-seam';
import { joinPreview } from './tool-join-seam-preview';
import type { PatternDocument } from './pattern-model';
import { type SeamTraversal, saveSeamLink } from './pattern-seam-links';

export class JoinSession {
  readonly plan = signal<JoinPlan>(emptyJoinPlan);
  readonly alignment = signal<JoinAlignment>('start');
  readonly linking = signal(false);
  readonly otherArmholePath = signal(false);
  readonly otherSleevePath = signal(false);
  readonly lastSavedLink = signal<string | null>(null);
  private ctx: CadPointerContext | null = null;
  private discardRegistered = false;

  /** Called by the tool on every press: the sidebar buttons and keys act through this context. */
  bind(ctx: CadPointerContext): void {
    this.ctx = ctx;
  }

  setPlan(plan: JoinPlan): void {
    if (plan.first?.end === null) {
      this.otherArmholePath.set(false);
      this.otherSleevePath.set(false);
    }
    this.plan.set(plan);
    if (plan.first && !this.discardRegistered && this.ctx) {
      this.discardRegistered = true;
      // Changing tool or pressing Escape before "Unir" drops the picks and the preview.
      this.ctx.discardOnToolChange(() => {
        this.discardRegistered = false;
        this.plan.set(emptyJoinPlan);
      });
    }
    this.refreshPreview();
  }

  setAlignment(alignment: JoinAlignment): void {
    this.alignment.set(alignment);
    this.refreshPreview();
  }

  setLinking(linking: boolean): void {
    this.linking.set(linking);
    this.refreshPreview();
  }

  togglePath(side: 'armhole' | 'sleeve'): void {
    const path = side === 'armhole' ? this.otherArmholePath : this.otherSleevePath;
    path.update((other) => !other);
    this.refreshPreview();
  }

  linkTraversals(doc: PatternDocument): { armhole: SeamTraversal; sleeve: SeamTraversal } | null {
    const join = resolveCompleteJoin(doc, this.plan());
    if (!join) return null;
    const first = seamDirection(join.first.panel, join.first.start, join.first.end);
    const second = seamDirection(join.second.panel, join.second.start, join.second.end);
    return {
      armhole: { ...join.first, direction: this.otherArmholePath() ? (first === 1 ? -1 : 1) : first },
      sleeve: { ...join.second, direction: this.otherSleevePath() ? (second === 1 ? -1 : 1) : second },
    };
  }

  saveLink(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const doc = ctx.state.doc();
    const traversals = this.linkTraversals(doc);
    if (!this.linking() || !traversals) return;
    const next = saveSeamLink(doc, traversals.armhole, traversals.sleeve);
    if (!next) return;
    const saved = next.seamLinks?.find((link) => !doc.seamLinks?.includes(link));
    ctx.state.commit(next);
    this.lastSavedLink.set(saved?.id ?? null);
    this.cancel();
  }

  /** Esc: forget the seams and the preview. */
  cancel(): void {
    this.plan.set(emptyJoinPlan);
    this.ctx?.showPreview(null);
  }

  /** "Unir" / Enter: moves the second panel into the joined position as one undo step. */
  confirm(): boolean {
    const ctx = this.ctx;
    if (!ctx || this.linking()) return false;
    const doc = ctx.state.doc();
    const join = resolveCompleteJoin(doc, this.plan());
    if (!join || !joinReport(doc, join).canJoin) return false;
    const placed = placeSecondPanel(join, this.alignment()).panel;
    if (!commitPanelChange(ctx, join.second.panel, () => placed)) return false;
    ctx.state.selection.set({ kind: 'panel', panelId: placed.id });
    this.cancel();
    return true;
  }

  private refreshPreview(): void {
    if (!this.ctx) return;
    const doc = this.ctx.state.doc();
    this.ctx.showPreview(joinPreview(doc, this.plan(), this.alignment(), this.linking() ? this.linkTraversals(doc) : null));
  }
}
