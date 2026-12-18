// The values in each tool's options panel (right sidebar), with the original editor's defaults.
import { signal } from '@angular/core';
import { type AllowanceFinish } from './pattern-allowance-outline';
import { type PanelRotation } from './pattern-model';
import { JoinSession } from './cad-join-session';
import type { NotchInnerIcon, NotchOutlineIcon } from './pattern-model';
import type { ControlPointRef } from './tool-align-pick';
import { defaultNotchStyle } from './tool-notch';

export type PerimeterMode = 'keepEnds' | 'oneWay' | 'bothWays';
export type AlignDirection = 'horizontal' | 'vertical';
export type CutPointMode = 'full' | 'clockwise';

export class CadToolSettings {
  // Gerar Painel
  readonly generateName = signal('');
  readonly generateTextSize = signal(1);
  /** Same angle convention as grain-direction.ts: 270 is the arrow →. */
  readonly generateGrainAngle = signal(270);
  readonly generateRotation = signal<PanelRotation>('180');
  readonly generateReference = signal(false);
  readonly generateSelectShape = signal(false);
  readonly generateDeleteLines = signal(false);
  // Margem de Costura
  readonly allowanceCm = signal(1);
  /** Final: null until the person edits it, which means "same as Inicial" (constant margin). */
  readonly allowanceEndCm = signal<number | null>(null);
  readonly allowanceFinish = signal<AllowanceFinish>('straight');
  // Bainha
  readonly hemCm = signal(1);
  readonly hemFolds = signal(1);
  readonly hemNotches = signal(false);
  // Pence
  readonly dartWidthCm = signal(2);
  readonly dartDepthCm = signal(10);
  // Redefinir Perímetro
  readonly perimeterLengthCm = signal(0);
  readonly perimeterMode = signal<PerimeterMode>('bothWays');
  // Gradação Automática (cm per size)
  readonly autoGradeHorizontalCm = signal(0);
  readonly autoGradeVerticalCm = signal(0);
  // Copiar Gradação
  readonly copyGradeX = signal(true);
  readonly copyGradeY = signal(true);
  // Alinhar Pontos
  readonly alignDirection = signal<AlignDirection>('horizontal');
  // Linhas Paralelas
  readonly parallelDistanceCm = signal(1);
  // Margem de Segurança (mm)
  readonly safetyMarginMm = signal(0.5);
  // Marcar Ponto de Corte
  readonly cutPointMode = signal<CutPointMode>('full');
  // Unir Painéis: seams picked so far and the Alinhamento choice (see cad-join-session.ts)
  readonly joinSession = new JoinSession();
  // Marcar Pique: "Ícone Contorno" + "Altura (mm)", "Ícone Interno" ('none' = no inner mark) + "Tamanho (mm)"
  readonly notchIcon = signal<NotchOutlineIcon>(defaultNotchStyle.icon);
  readonly notchHeightMm = signal(defaultNotchStyle.heightMm);
  // Defaults are the original's: Traço, 6 mm, Cruz, 10 mm (see defaultNotchStyle in tool-notch.ts).
  readonly notchInnerIcon = signal<NotchInnerIcon | 'none'>(defaultNotchStyle.innerIcon ?? 'none');
  readonly notchInnerSizeMm = signal(defaultNotchStyle.innerSizeMm);
  // Pence: "Abrir painel" on cuts the dart wedge out; off only marks its two legs
  readonly dartOpensPanel = signal(true);
  // Alinhar Pontos: the points picked so far, the first one is the reference
  readonly alignPicks = signal<ControlPointRef[]>([]);
}
