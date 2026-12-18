// The editor's tools, with the names, sections and shortcut keys the original editor uses.

export type CadToolId =
  | 'select'
  // Construção
  | 'rectangle'
  | 'ellipse'
  | 'line'
  | 'curve'
  | 'extend'
  | 'freehand'
  | 'points'
  | 'text'
  | 'digitize'
  | 'perimeter'
  // Modelagem
  | 'generate'
  | 'allowance'
  | 'hem'
  | 'notch'
  | 'dart'
  | 'fold'
  | 'unfold'
  | 'groupGrade'
  | 'align'
  | 'parallel'
  | 'measure'
  | 'proximity'
  | 'join'
  | 'sizeTable'
  // Gradação
  | 'grade'
  | 'autoGrade'
  | 'copyGrade'
  // Encaixe
  | 'groupPanels'
  | 'safetyMargin'
  | 'cutPoint';

export type CadToolSection = 'construction' | 'patternMaking' | 'grading' | 'marker';

export interface CadTool {
  id: CadToolId;
  label: string;
  /** Shortcut key, shown in the tooltip and in the expanded toolbox. Empty = no shortcut. */
  key: string;
  /** What to do with it, shown in "Precisa de Ajuda?" while the tool is active. */
  hint: string;
}

export interface CadToolGroup {
  section: CadToolSection;
  title: string;
  /** Gradação starts collapsed in the original toolbox; Encaixe starts open, with its tools disabled. */
  startsCollapsed: boolean;
  tools: CadTool[];
}

export const selectTool: CadTool = {
  id: 'select',
  label: 'Selecionar',
  key: 'V',
  hint: 'Clique para selecionar. Arraste painéis e pontos para movê-los. Shift + clique seleciona mais de um painel.',
};

export const constructionTools: CadTool[] = [
  { id: 'rectangle', label: 'Retângulo', key: 'R', hint: 'Arraste na mesa para desenhar um painel retangular.' },
  { id: 'ellipse', label: 'Elipse', key: 'O', hint: 'Arraste na mesa para desenhar um painel oval.' },
  { id: 'line', label: 'Linha', key: 'L', hint: 'Clique para marcar cada canto. Clique no primeiro ponto (ou Enter) para fechar o painel.' },
  { id: 'curve', label: 'Curva', key: 'C', hint: 'Arraste o meio de uma linha para curvá-la. Duplo clique na alça deixa a linha reta de novo.' },
  { id: 'extend', label: 'Estender Linha', key: 'E', hint: 'Clique na ponta de uma reta para prolongá-la até o primeiro elemento que ela encontrar na mesma direção.' },
  { id: 'freehand', label: 'Mão Livre', key: 'H', hint: 'Desenhe o contorno do painel com o mouse ou o dedo.' },
  { id: 'points', label: 'Marcar Pontos', key: 'P', hint: 'Clique numa linha do painel para criar um ponto novo.' },
  { id: 'text', label: 'Texto', key: 'T', hint: 'Clique na mesa para escrever uma anotação.' },
  { id: 'digitize', label: 'Digitalização de Painéis', key: 'W', hint: 'Escolha a foto de um molde de papel e contorne-a com a Linha para criar o painel.' },
  { id: 'perimeter', label: 'Redefinir Perímetro', key: 'X', hint: 'Clique numa linha, escolha o comprimento desejado e como ajustar os pontos, e clique em Redefinir.' },
];

export const patternMakingTools: CadTool[] = [
  { id: 'generate', label: 'Gerar Painel', key: 'M', hint: 'Selecione uma forma fechada, dê um nome e clique em Gerar painel para transformar as linhas em painel.' },
  { id: 'allowance', label: 'Margem de Costura', key: '1', hint: 'Clique no painel para selecioná-lo; depois numa linha para aplicar a margem só nela, ou use Aplicar costura em todo o painel.' },
  { id: 'hem', label: 'Bainha', key: '7', hint: 'Clique numa linha, arraste para fora e dê um duplo clique para criar a bainha (largura × dobras) só naquela linha.' },
  { id: 'notch', label: 'Marcar Pique', key: '4', hint: 'Dê um duplo clique no contorno, em uma reta ou curva, para marcar o pique. Repita sobre um pique para trocar o ícone ou removê-lo.' },
  { id: 'dart', label: 'Pence', key: '8', hint: 'Clique perto de um ponto de referência, deslize pela linha para ver a pence e clique para confirmar.' },
  { id: 'fold', label: 'Dobrar Painel', key: '3', hint: 'Arraste dentro do painel para ver a sombra da parte dobrada e dê um duplo clique para confirmar a dobra.' },
  { id: 'unfold', label: 'Desdobrar Painel', key: '2', hint: 'Arraste em direção à linha de dobra e dê um duplo clique para espelhar o painel e abrir a peça inteira.' },
  { id: 'groupGrade', label: 'Agrupar Gradação', key: '', hint: 'Selecione os painéis separados com Shift + clique e dê um duplo clique em um deles para juntar todos num painel só, com a gradação.' },
  { id: 'align', label: 'Alinhar Pontos', key: 'Y', hint: 'Selecione dois pontos, escolha o sentido e clique em Aplicar para deixá-los na mesma linha.' },
  { id: 'parallel', label: 'Linhas Paralelas', key: '6', hint: 'Aperte sobre uma linha, arraste para o lado e dê um duplo clique para criar a paralela na distância escolhida.' },
  { id: 'measure', label: 'Fita Métrica', key: 'N', hint: 'Clique em dois pontos para ver a distância. Dê um duplo clique em segmentos de painéis para conferir as medidas por tamanho.' },
  { id: 'proximity', label: 'Conferência por Aproximação', key: 'B', hint: 'Clique numa linha de um painel e depois numa linha de outro para comparar os comprimentos (ex.: cava e manga).' },
  { id: 'join', label: 'Unir Painéis', key: 'J', hint: 'Clique no ponto inicial e no final da costura do 1º painel e depois nos do 2º. Enter une, Esc cancela.' },
  { id: 'sizeTable', label: 'Tabela de Medidas', key: 'D', hint: 'Veja as medidas do molde por tamanho e crie novas em Nova Medida.' },
];

export const gradingTools: CadTool[] = [
  { id: 'grade', label: 'Gradação', key: '5', hint: 'Clique num ponto e informe quanto ele anda, em cada eixo, de um tamanho para o seguinte.' },
  { id: 'autoGrade', label: 'Gradação Automática', key: 'A', hint: 'Informe quanto o painel cresce por tamanho e clique no painel para gradar todos os pontos de uma vez.' },
  { id: 'copyGrade', label: 'Copiar Gradação', key: '9', hint: 'Clique no ponto de origem e depois no ponto que deve receber a mesma gradação.' },
];

export const markerTools: CadTool[] = [
  { id: 'groupPanels', label: 'Agrupar Painéis', key: '', hint: 'Selecione painéis com Shift + clique para movê-los juntos no encaixe.' },
  { id: 'safetyMargin', label: 'Margem de Segurança', key: 'S', hint: 'Define a folga mínima entre os painéis no encaixe.' },
  { id: 'cutPoint', label: 'Marcar Ponto de Corte', key: 'K', hint: 'Clique no contorno de um painel para marcar onde o corte começa.' },
];

export const toolGroups: CadToolGroup[] = [
  { section: 'construction', title: 'Construção', startsCollapsed: false, tools: constructionTools },
  { section: 'patternMaking', title: 'Modelagem', startsCollapsed: false, tools: patternMakingTools },
  { section: 'grading', title: 'Gradação', startsCollapsed: true, tools: gradingTools },
  { section: 'marker', title: 'Encaixe', startsCollapsed: false, tools: markerTools },
];

export const allTools: CadTool[] = [selectTool, ...toolGroups.flatMap((group) => group.tools)];

/**
 * Tools of the paid Encaixe module. Without it the original shows them grey and disabled: no click, no
 * shortcut key, no way to make them the active tool. This is the one place that says so; their pointer
 * handlers stay in the code but cannot be reached. Remove an id here to turn that tool back on.
 */
export const moduleLockedTools: ReadonlySet<CadToolId> = new Set<CadToolId>(['groupPanels', 'safetyMargin', 'cutPoint']);

/** Tooltip note of a tool that belongs to a module the account does not have. */
export const moduleLockedNote = 'Faz parte do módulo Encaixe.';

export function isToolAvailable(id: CadToolId): boolean {
  return !moduleLockedTools.has(id);
}

/** The tool a shortcut key picks; a tool that is not available has no shortcut. */
export function toolByKey(key: string): CadTool | undefined {
  const wanted = key.toUpperCase();
  if (!wanted) return undefined;
  return allTools.find((tool) => tool.key === wanted && isToolAvailable(tool.id));
}

export function toolById(id: CadToolId): CadTool {
  return allTools.find((tool) => tool.id === id) ?? selectTool;
}

/** Tools that act on a panel's edges, so the canvas shows clickable edges for them. */
export const edgeTools: ReadonlySet<CadToolId> = new Set<CadToolId>([
  'points',
  'hem',
  'notch',
  'dart',
  'fold',
  'unfold',
  'allowance',
  'perimeter',
  'parallel',
  'proximity',
  'join',
  'cutPoint',
]);

/** Tools that act on a panel's points. */
export const pointTools: ReadonlySet<CadToolId> = new Set<CadToolId>(['align', 'grade', 'copyGrade', 'extend']);
