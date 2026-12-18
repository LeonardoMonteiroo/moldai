// Which module reacts to a press for each tool. A Record, so adding a tool id to cad-tools.ts
// fails the build until it gets a handler here.
import type { CadToolId } from './cad-tools';
import type { CadToolDownHandler } from './cad-pointer-context';
import { downSelectTool } from './cad-pointer-select';
import { downEllipseTool, downFreehandTool, downRectangleTool } from './cad-pointer-lines';
import { downCurveLineTool, downLineTool, downMarkPointsTool } from './cad-pointer-line-draw';
import { downTextTool } from './cad-pointer-text';
import { downMeasureTool, downProximityTool } from './cad-pointer-measure';
import { downCutPointTool } from './cad-pointer-edge-tools';
import { downGradeTool } from './cad-pointer-point-tools';
import { selectOnly } from './cad-pointer-panel-tools';
import { downJoinSeamTool } from './cad-pointer-join';
import { downAllowanceTool } from './cad-pointer-allowance-tool';
import { downNotchGestureTool } from './cad-pointer-notch';
import { downDartGestureTool } from './cad-pointer-dart';
import { downExtendToHitTool } from './cad-pointer-extend';
import { downPerimeterPickTool } from './cad-pointer-perimeter';
import { downAlignPicksTool } from './cad-pointer-align';
import { downHemGestureTool } from './cad-pointer-hem';
import { downFoldGestureTool, downUnfoldGestureTool } from './cad-pointer-fold';
import { downParallelLineTool } from './cad-pointer-parallel';
import { downAutoGradeAtCenterTool, downCopyGradeBySizeTool, downGroupGradeTool } from './cad-pointer-grade';
import { downGenerateTool } from './cad-pointer-generate-tool';
import { type CadDigitizeBackground, digitizeToolHandler } from './cad-pointer-digitize';

export function createCadToolHandlers(background: CadDigitizeBackground): Record<CadToolId, CadToolDownHandler> {
  return {
    select: downSelectTool,
    // Construção
    rectangle: downRectangleTool,
    ellipse: downEllipseTool,
    line: downLineTool,
    curve: downCurveLineTool,
    extend: downExtendToHitTool,
    freehand: downFreehandTool,
    points: downMarkPointsTool,
    text: downTextTool,
    digitize: digitizeToolHandler(background),
    perimeter: downPerimeterPickTool,
    // Modelagem
    generate: downGenerateTool,
    allowance: downAllowanceTool,
    hem: downHemGestureTool,
    notch: downNotchGestureTool,
    dart: downDartGestureTool,
    fold: downFoldGestureTool,
    unfold: downUnfoldGestureTool,
    groupGrade: downGroupGradeTool,
    align: downAlignPicksTool,
    parallel: downParallelLineTool,
    measure: downMeasureTool,
    proximity: downProximityTool,
    join: downJoinSeamTool,
    sizeTable: selectOnly,
    // Gradação
    grade: downGradeTool,
    autoGrade: downAutoGradeAtCenterTool,
    copyGrade: downCopyGradeBySizeTool,
    // Encaixe
    groupPanels: selectOnly,
    safetyMargin: selectOnly,
    cutPoint: downCutPointTool,
  };
}
