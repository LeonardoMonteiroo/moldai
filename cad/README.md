# Modelagem CAD do MoldAI

O módulo adapta o editor do [Moldecraft](https://github.com/LeonardoMonteiroo/moldecraft/tree/a5a1537b2b4e12fa0a9ef0f9d4b2daef2aedfc36/app/src/app/editor) para o MoldAI. O catálogo de ferramentas e os atalhos ficam em `src/editor/cad-tools.ts`. O pacote mantém o motor geométrico e a interface Angular isolados do React. Não precisa de conta ou servidor do Moldecraft.

## Uso

O editor abre em **Modelagem CAD**. Selecione um painel criado à mão, gerado ou importado e use **Pedir à IA** para descrever o ajuste. A conversa fica em um balão sobre a mesa. A coluna esquerda reúne 10 ferramentas de construção, 14 de modelagem e 3 de gradação. A seta dupla mostra ou oculta os nomes. À direita ficam propriedades, painéis e tamanhos.

Para criar uma peça, desenhe um retângulo, use **Gerar Painel**, selecione a forma, dê um nome e confirme. Selecione o painel para ajustar quantidade, fio e dimensões. Use **PDF** para configurar papel e impressão em escala real ou **SVG** para baixar o desenho vetorial.

O primeiro acesso usa o molde aberto ou uma mesa vazia. O adaptador converte as coordenadas para centímetros e aproxima curvas cúbicas com arcos quadráticos editáveis. Painéis gerados mantêm a margem de costura e os piques simples e duplos. Uma dobra na borda continua sendo uma dobra de corte, enquanto o eixo que atravessa um painel inteiro entra como linha de construção. A grade parte dos nomes e do tamanho base. As regras de gradação e os vínculos paramétricos do molde original não são transferidos. A imagem usada para digitalização é temporária.

## Edição com IA

O CAD é a fonte da geometria do projeto. A rota de gravação salva o documento e o servidor deriva os contornos de visualização quando lê o projeto. O balão aguarda a gravação pendente e envia o identificador da peça selecionada e a revisão atual. O servidor valida os comandos sobre a revisão bloqueada. Uma resposta válida chega à mesa como uma única alteração, que pode ser desfeita com Ctrl+Z. Não é preciso copiar ou reaplicar o molde.

O assistente pode redimensionar, mover, rodar, espelhar, alterar vértices e controles de curva, mudar margens, marcar piques e editar nome, quantidade e fio. Ele atua em painéis. Use **Gerar Painel** para transformar uma linha fechada em peça. Textos e linhas soltas não são alvos dos comandos. A ficha paramétrica e a prova 3D ainda dependem de uma especificação de roupa. A versão do CAD tem histórico de desfazer durante a sessão, independente do histórico de especificações.

## Importação

Em **Importar**, confira a unidade, as camadas e os nomes. **Abrir no CAD** usa os contornos fechados de corte do DXF, sem custo de IA. O eixo Y é invertido e a escala é convertida para centímetros. Linhas de fio são associadas pelo ponto médio dentro do painel. Piques de dois pontos a até 2,5 mm de uma borda são ligados à borda mais próxima. Costuras e marcas não associadas permanecem como linhas auxiliares. Regras RUL não são aplicadas. Entidades não reconhecidas pelo leitor DXF são indicadas na verificação. **Reconstruir com IA** é uma opção separada para inferir uma roupa paramétrica a partir da prévia, com possível alteração de medidas.

## Desenvolvimento

Use Node 22.17 ou compatível. Na raiz, `npm run dev` e `npm run build` compilam o módulo antes do Next.js. Após editar o CAD durante o desenvolvimento, execute `npm run build:cad` e reabra a área. O script instala as dependências locais conforme o lockfile e gera os arquivos em `public/cad`. Para executar os testes geométricos, rode `npm test` dentro de `cad`.

O componente `CadWorkspace` inicializa o editor em um iframe de mesma origem e envia mudanças a `/api/patterns/[id]/cad`. A rota valida o proprietário, limita o corpo a 4 MiB e compara a revisão dentro da transação. Se outra aba gravar primeiro, baixe a cópia JSON antes de fechar. Esse arquivo serve para recuperação manual.

A paleta da plataforma fica em `styles/moldai-palette.css`, na raiz. O aplicativo usa esses tokens em `app/globals.css`, e o build do CAD inclui o mesmo arquivo no CSS do iframe. O tema ativo `moldai`, em `cad/src/theme.css`, liga os tokens às variáveis do editor. As cores de gradação e os estilos de impressão seguem regras próprias.
