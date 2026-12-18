import type { CadCommandsService } from './cad-commands.service';
import { cadMeasureCheckFor } from './cad-measure-check-state';
import type { CadHit, CadPointerController } from './cad-pointer-controller';
import { panelMarks } from './cad-render';
import { drawnLineLength, isRedefinableLine } from './cad-tool-options-perimeter-line';
import { type CadToolId, toolById } from './cad-tools';
import type { CadSelection } from './editor-state.service';
import { reverseGrain } from './grain-direction';
import { type Vec, closestOnSegment, pointInPolygon } from './pattern-geometry';
import { hitLines } from './pattern-line-path';
import { updateLine } from './pattern-lines';
import { type PatternPanel, cuttingOutline, edgeLength, toTable } from './pattern-model';
import { insertPoint, removeNotch, toggleFold, unfoldPanel, updatePanel } from './pattern-operations';
import { edgeParameterAt, findEdgeNear } from './tool-edge-hit';

export interface CadContextAction {
  label: string;
  icon: { kind: 'tool'; name: CadToolId } | { kind: 'editor' | 'sidebar'; name: string };
  run(): void;
}

export function cadContextActions(pointer: CadPointerController, commands: CadCommandsService, hit: CadHit, world: Vec, openProperties: () => void) {
  const { state } = pointer;
  const doc = state.doc();
  const radius = 6 / state.view().scale;
  const actions: CadContextAction[] = [];
  const add = (label: string, icon: string | CadContextAction['icon'], run: () => void) => {
    actions.push({ label, icon: typeof icon === 'string' ? { kind: 'editor', name: icon } : icon, run });
  };
  const choose = (id: CadToolId) => {
    if (state.tool() !== id) pointer.cancelDraft();
    commands.chooseTool(id);
  };
  const tool = (id: CadToolId, begin?: () => void) => add(toolById(id).label, { kind: 'tool', name: id }, () => {
    choose(id);
    begin?.();
  });
  const menu = (label: string, selection: CadSelection) => ({ label, selection, actions });
  const remove = (label: string, icon = 'trash') => add(label, icon, () => {
    choose('select');
    commands.remove();
  });
  const properties = () => add('Propriedades', 'sliders', () => {
    choose('select');
    openProperties();
  });
  const transform = () => {
    add('Duplicar', 'duplicate', () => commands.duplicate());
    add('Espelhar da esquerda para a direita', 'flip-horizontal', () => commands.flip('vertical'));
    add('Espelhar de cima para baixo', 'flip-vertical', () => commands.flip('horizontal'));
  };
  const perimeter = (length: number) => tool('perimeter', () => state.settings.perimeterLengthCm.set(Math.round(length * 100) / 100));
  const changePanel = (panel: PatternPanel, change: (current: PatternPanel) => PatternPanel) => {
    choose('select');
    state.commit(updatePanel(doc, panel.id, change));
  };

  if (hit.kind === 'text' && hit.textId) {
    const textId = hit.textId;
    add('Editar texto', 'pencil', () => {
      choose('text');
      pointer.textEdit.startExisting(textId);
    });
    remove('Remover texto');
    return menu('Texto', { kind: 'text', textId });
  }

  const panel = doc.panels.find((p) => p.id === hit.panelId && !p.hidden && !p.locked);
  const index = hit.index;
  if (panel && index !== undefined && hit.kind === 'point') {
    properties();
    tool('align');
    tool('grade');
    tool('copyGrade');
    tool('extend');
    tool('notch');
    tool('measure');
    if (panel.points.length > 3) remove('Remover ponto');
    return menu('Ponto do painel', { kind: 'point', panelId: panel.id, index });
  }

  if (panel && index !== undefined && hit.kind === 'notch') {
    tool('notch');
    add('Remover pique', 'trash', () => changePanel(panel, (p) => removeNotch(p, index)));
    return menu('Pique', { kind: 'panel', panelId: panel.id });
  }

  const edgeHit = panel && index !== undefined && (hit.kind === 'edge' || hit.kind === 'midpoint' || hit.kind === 'control')
    ? { panel, edge: index }
    : findEdgeNear(panel ? [panel] : doc.panels.filter((p) => !p.locked), world, radius);
  if (edgeHit) {
    const { panel: owner, edge } = edgeHit;
    const selection = { kind: 'edge', panelId: owner.id, edge } as const;
    if (owner.foldEdge === edge) {
      if (!owner.curves[edge]) {
        add('Desdobrar pelo eixo', { kind: 'tool', name: 'unfold' }, () => {
          changePanel(owner, (p) => unfoldPanel(p, edge));
          state.selection.set({ kind: 'panel', panelId: owner.id });
        });
      }
      add('Remover marca de dobra', 'trash', () => changePanel(owner, (p) => toggleFold(p, edge)));
    }
    add('Inserir ponto', { kind: 'tool', name: 'points' }, () => changePanel(owner, (p) => insertPoint(p, edge, edgeParameterAt(p, edge, world), doc.baseSize)));
    tool('curve');
    perimeter(edgeLength(owner, edge));
    add('Medir segmento', { kind: 'tool', name: 'measure' }, () => {
      choose('measure');
      cadMeasureCheckFor(state).addEdge(owner, edge);
    });
    tool('allowance');
    tool('hem');
    tool('notch');
    tool('dart');
    tool('proximity');
    if (!owner.curves[edge]) {
      tool('parallel');
      if (owner.foldEdge !== edge) add('Marcar como eixo de dobra', { kind: 'tool', name: 'fold' }, () => changePanel(owner, (p) => toggleFold(p, edge)));
    } else {
      remove('Endireitar curva', 'line');
    }
    return menu(owner.foldEdge === edge ? 'Eixo de dobra' : owner.curves[edge] ? 'Curva do painel' : 'Linha do painel', selection);
  }

  if (panel) {
    const { x1, y1, x2, y2 } = panelMarks(panel).grain;
    if (closestOnSegment(world, { x: x1, y: y1 }, { x: x2, y: y2 }).distance <= radius) {
      add('Inverter sentido do fio', { kind: 'sidebar', name: 'swap' }, () => changePanel(panel, (p) => ({ ...p, grainAngle: reverseGrain(p.grainAngle) })));
      properties();
      return menu('Eixo do fio', { kind: 'panel', panelId: panel.id });
    }
  }

  const lineHit = hitLines(doc.lines, world, radius);
  const line = lineHit && doc.lines.find((item) => item.id === lineHit.lineId);
  if (line && lineHit) {
    const selection = { kind: 'line', lineId: line.id } as const;
    const pointIndex = lineHit.pointIndex;
    if (pointIndex !== null && (!state.display.hidePoints() || state.selectedLine()?.id === line.id)) {
      tool('align');
      if (!line.closed && !line.smooth && (pointIndex === 0 || pointIndex === line.points.length - 1)) tool('extend');
      tool('measure');
      if (line.points.length > (line.closed ? 3 : 2)) {
        add('Remover ponto', 'trash', () => {
          choose('select');
          state.commit(updateLine(doc, line.id, (l) => ({ ...l, points: l.points.filter((_, i) => i !== pointIndex) })));
        });
      }
      return menu('Ponto de construção', selection);
    }
    properties();
    if (line.closed) tool('generate');
    if (isRedefinableLine(line)) perimeter(drawnLineLength(line));
    if (!line.smooth || line.points.length < 3) tool('parallel');
    tool('measure');
    transform();
    remove('Remover linha');
    return menu(line.smooth ? 'Curva de construção' : 'Linha de construção', selection);
  }

  const piece = panel ?? [...doc.panels].reverse().find((p) => p.locked && !p.hidden && pointInPolygon(world, toTable(p, cuttingOutline(p))));
  if (!piece) return null;
  properties();
  add(piece.locked ? 'Destravar painel' : 'Travar painel', piece.locked ? 'unlock' : 'lock', () => commands.toggleLock());
  if (!piece.locked) {
    transform();
    tool('allowance');
    tool('fold');
    if (piece.foldEdge !== null) tool('unfold');
    tool('join');
    tool('autoGrade');
    remove('Remover painel');
  }
  return menu('Painel', { kind: 'panel', panelId: piece.id });
}
