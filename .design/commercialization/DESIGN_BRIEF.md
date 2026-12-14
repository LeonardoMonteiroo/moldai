# Design Brief: MoldAI Comercializável

## Problema

Quem modela roupas hoje precisa transformar uma ideia, referência ou molde existente em uma base ajustável e exportável. Iniciantes não sabem por onde começar nem confiam que o resultado vai servir; profissionais perdem tempo repetindo medidas, correções, graduação e preparação para exportação.

## Solução

O MoldAI deve ser apresentado como um ateliê assistido por IA: a pessoa descreve o que quer ou importa um molde, recebe uma primeira versão utilizável, ajusta conversando com a IA e exporta para o fluxo de produção. A experiência deve revelar valor antes de cobrar e conduzir o usuário até o primeiro resultado concreto.

## Público e jobs-to-be-done

- **Iniciantes:** “Quero criar meu primeiro molde sem dominar modelagem técnica.”
- **Profissionais:** “Quero chegar mais rápido a um molde ajustado, graduado e exportável.”
- **Job compartilhado:** começar do zero ou importar um molde existente, ajustar com segurança e obter um arquivo que possa ser usado no ateliê.

## Critério de sucesso

O funil precisa medir e melhorar:

1. visita → cadastro;
2. cadastro → onboarding concluído;
3. onboarding → primeiro molde criado;
4. primeiro molde → primeira geração/importação concluída;
5. resultado → segundo ajuste ou exportação;
6. usuário ativo → compra/assinatura Stripe;
7. retenção em 7 e 30 dias.

## Princípios de experiência

1. **Resultado antes de complexidade** — o primeiro caminho mostra um resultado de molde rapidamente; detalhes técnicos aparecem conforme necessário.
2. **IA com controle humano** — cada sugestão explica o que mudou, permite desfazer e não promete precisão que o produto não consegue garantir.
3. **Do ateliê para a produção** — importação, ajustes, graduação e exportação são apresentados como uma jornada única, não como ferramentas isoladas.

## Direção visual e de mensagem

- **Tom:** claro, confiável, acolhedor para iniciantes e eficiente para profissionais.
- **Promessa principal:** “Crie e ajuste moldes de costura conversando com a IA.”
- **Prova de produto:** fluxo real “descrever → gerar → ajustar → exportar”, com linguagem honesta sobre créditos e formatos.
- **Anti-referências:** dashboard genérico de SaaS, promessa de “molde perfeito” sem validação e interface que esconde a IA atrás de automações opacas.

## Entregas prioritárias

| Entrega                           | Status           | Observação                                                                                      |
| --------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------- |
| Landing orientada a dois públicos | Existe / Refinar | Hero deve explicar criação do zero e importação; CTAs levam ao primeiro resultado.              |
| Jornada de onboarding             | Existe / Refinar | Perguntar nível e intenção: criar ou importar.                                                  |
| Primeiro molde do zero            | Existe / Validar | Medir tempo até geração e taxa de conclusão.                                                    |
| Importar e ajustar molde          | Existe / Validar | Tratar como caminho de ativação de primeira classe.                                             |
| Eventos de funil                  | Parcial / Novo   | Instrumentar sem enviar texto ou imagens pessoais por padrão.                                   |
| Stripe real                       | Parcial / Ativar | O código já possui provider Stripe, mas o mock ainda é padrão.                                  |
| Provider OpenAI                   | Em andamento     | OpenAI vira padrão configurável; Anthropic permanece como fallback de comparação.               |
| Comparação custo/qualidade        | Novo             | Executar evals por modelo e registrar latência, tokens, falhas, reparos e qualidade da decisão. |

## Key interactions

- O onboarding escolhe “Criar do zero” ou “Importar molde” e ajusta a primeira ação do dashboard.
- A criação começa com exemplos de prompts para iniciantes, mas mantém entrada livre para profissionais.
- A importação mostra etapas claras: arquivo → camadas → verificação → ajuste com IA.
- Cada geração informa estado, custo em créditos, alteração aplicada e ação de desfazer/restaurar.
- Quando o usuário atingir um limite, o paywall oferece Stripe com contexto da ação interrompida.

## Métricas técnicas e de produto

Registrar no servidor, com IDs anônimos de conta/padrão e sem conteúdo de chat por padrão: `landing_cta_clicked`, `signup_completed`, `onboarding_completed`, `pattern_created`, `generation_started`, `generation_succeeded`, `generation_failed`, `import_started`, `import_completed`, `adjustment_applied`, `export_started`, `export_completed`, `paywall_shown`, `checkout_started`, `checkout_completed`, `model_provider`, `model_name`, `latency_ms`, `input_tokens`, `output_tokens`, `repaired`.

## Acessibilidade e responsividade

Preservar o sistema visual existente, navegação por teclado, foco visível, contraste AA, regiões de status para geração e uma experiência móvel que mantenha o CTA principal, a conversa e a visualização do molde utilizáveis.

## Fora de escopo inicial

- Criar uma comunidade ou marketplace antes de validar o fluxo principal.
- Treinar um modelo próprio antes de medir a qualidade dos modelos disponíveis.
- Prometer ajuste perfeito sem teste físico ou validação do usuário.
- Criar planos complexos antes de validar o primeiro caminho de pagamento via Stripe.

## Decisões pendentes

- Modelos OpenAI candidatos e matriz de custo/qualidade.
- Preço e quantidade de créditos por plano.
- Eventos e ferramenta de analytics de produto.
- Critério de “geração boa” no eval: validade técnica, utilidade percebida, taxa de correção e custo.
