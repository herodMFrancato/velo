# Casos de Teste Funcionais - Velô Sprint

## Informações do Sistema

**Nome do sistema:** Velô Sprint - Configurador de Veículo Elétrico

**Descrição:** SPA em React e TypeScript para apresentar o veículo Velô Sprint, configurar cor exterior, rodas e opcionais, calcular o preço, registrar pedidos com pagamento à vista ou financiamento, consultar análise de crédito no fluxo financiado e consultar pedidos pelo número. O frontend usa Zustand com persistência local; pedidos são gravados no Supabase e a análise de crédito é encaminhada por uma Edge Function.

**Módulos/Funcionalidades a cobrir:**
- Landing Page: apresentação do veículo e navegação para configuração e consulta de pedidos.
- Configurador de Veículo: cores exteriores, rodas, opcionais e preço dinâmico.
- Checkout/Pedido: dados do cliente, loja de retirada, aceite de termos, forma de pagamento e gravação do pedido.
- Análise de Crédito Automática: consulta externa usada para pedidos financiados e atribuição de status.
- Confirmação: resultado do pedido, resumo e acesso à consulta ou a uma nova configuração.
- Consulta de Pedidos: pesquisa pelo número, exibição de status e dados associados.

**Perfis de usuário:** Cliente (usuário comum). Não foi encontrada autenticação nem distinção técnica entre perfis no fluxo atual. A aplicação não possui casos de permissão por nível de acesso além do comportamento público disponível ao cliente.

**Regras de negócio relevantes para os casos:**
- Preço base: R$ 40.000.
- Rodas Aero: sem adicional; rodas Sport: +R$ 2.000.
- Precision Park: +R$ 5.500; Flux Capacitor: +R$ 5.000. Os opcionais podem ser combinados.
- Pagamento à vista: total igual ao preço da configuração; não solicita análise de crédito.
- Financiamento: 12 parcelas e juros compostos fixos de 2% ao mês, conforme regra de produto. Para os casos abaixo, considera-se a fórmula de parcelas fixas (Price): `parcela = saldo × [i × (1 + i)^n] / [(1 + i)^n - 1]`, com `i = 0,02` e `n = 12`. Confirmar com o responsável de negócio se essa é a fórmula financeira pretendida.
- Análise de crédito sem exceção de entrada: score > 700 = aprovado; score de 501 a 700 = em análise; score <= 500 = reprovado.
- Entrada >= 50% do preço da configuração aprova automaticamente, independentemente do score.
- A consulta funcional é feita pelo número do pedido (`order_number`). O campo vazio ou composto apenas por espaços não deve permitir iniciar a busca.

## Análise do Projeto e Pontos de Atenção

Os casos definem o comportamento esperado a partir das regras acima. A implementação atual apresenta divergências que devem ser tratadas como defeitos ou decisões pendentes, não como resultados esperados:

- O checkout calcula cada parcela como `(saldo / 12) * 1,02`, que não corresponde à fórmula composta de parcelas fixas descrita neste documento. Há uma função de cálculo composto no store, mas o checkout não a utiliza.
- A exceção de entrada no checkout só é aplicada quando o score é menor que 700. Score exatamente 700 com entrada >= 50% permanece em análise, contrariando a regra de exceção independente do score.
- A tela de confirmação apresenta qualquer status diferente de `APROVADO` como “Crédito Reprovado”; `EM_ANALISE` não tem mensagem específica de análise.
- A interface permite selecionar cor exterior, rodas e opcionais, mas não oferece controle para selecionar interior. O estado local tem cores de interior, mas as migrations removem a coluna de interior e a leitura do pedido fixa um valor de interior.
- A API de crédito depende de função implantada, configuração externa e resposta numérica de score. A função gera um token aleatório localmente; o código não comprova integração de autenticação válida com o provedor. Executar os casos de score somente com ambiente de sandbox autorizado e CPFs de teste fornecidos pelo provedor.
- A leitura e inserção na tabela de pedidos possuem políticas RLS públicas (`SELECT` e `INSERT` sem restrição). A tela solicita o número do pedido, mas a política do banco não limita a leitura a esse número. Isso é uma lacuna de controle de acesso a ser avaliada separadamente; não se presume autorização por perfil.
- O pedido reconstruído do banco não recupera interior, loja ou valor da parcela. Validar os dados efetivamente persistidos e considerar a divergência ao comparar o resumo imediato da confirmação com uma consulta posterior.
- O estado de confirmação é enviado pela navegação (`location.state`). Acessar `/success` sem esse estado redireciona à landing page.

**Pré-requisitos gerais de execução:** aplicação web disponível em `http://localhost:5173`; Supabase configurado e acessível para criação/consulta de pedidos; loja de retirada disponível; ambiente de teste isolado; e, para os cenários de crédito, sandbox ou CPFs de teste controlados que retornem os scores indicados. Não utilizar dados pessoais reais.

**Dados de teste genéricos:** usar nome e sobrenome com pelo menos dois caracteres, email de teste válido, telefone no formato `(99) 99999-9999`, CPF de teste no formato `999.999.999-99`, uma das lojas exibidas no checkout e aceite dos termos. Os casos não dependentes de persistência podem ser executados sem criar pedidos reais.

## Casos de Teste

### CT01 - Exibir a landing page do Velô Sprint

#### Objetivo
Confirmar que a página inicial apresenta o veículo, informações principais e caminhos de navegação.

#### Pré-Condições
- Aplicação disponível.
- Cliente sem necessidade de autenticação.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Acessar a rota `/`. | A landing page é carregada sem erro. |
| 2 | Verificar o título principal e as informações de autonomia, aceleração e potência. | O modelo Velô Sprint e as especificações estáticas são exibidos. |
| 3 | Verificar os controles de navegação para configurar e consultar pedido. | Os caminhos para `/configure` e `/lookup` estão disponíveis. |

#### Resultados Esperados
- A landing page permanece utilizável e direciona o cliente aos fluxos principais.

#### Critérios de Aceitação
- O título da página identifica o produto.
- Os controles de configuração e consulta navegam para suas respectivas páginas.

### CT02 - Navegar da landing page para o configurador e para a consulta

#### Objetivo
Validar os caminhos de entrada para as principais jornadas a partir da landing page.

#### Pré-Condições
- Cliente está na rota `/`.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Acionar “Configure Agora” ou “Configure o Seu”. | A rota `/configure` é aberta e o configurador aparece. |
| 2 | Voltar à landing page. | A rota `/` é exibida. |
| 3 | Acionar “Consultar Pedido” no cabeçalho. | A rota `/lookup` é aberta e o formulário de consulta aparece. |

#### Resultados Esperados
- A navegação entre landing, configuração e consulta funciona sem exigir conta.

#### Critérios de Aceitação
- Cada link leva à rota correspondente.
- O cabeçalho móvel também oferece os mesmos destinos quando aberto em viewport móvel.

### CT03 - Exibir configuração padrão e preço base

#### Objetivo
Confirmar a configuração inicial e o preço inicial do veículo.

#### Pré-Condições
- Abrir `/configure` em um navegador sem configuração anterior salva, ou limpar o armazenamento local do app.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Abrir o configurador. | O veículo é exibido com cor Glacier Blue e rodas Aero selecionadas por padrão. |
| 2 | Conferir o estado dos opcionais. | Precision Park e Flux Capacitor aparecem desmarcados. |
| 3 | Conferir o preço de venda. | O total exibido é R$ 40.000. |

#### Resultados Esperados
- A configuração padrão corresponde ao preço base, sem opcionais ou rodas Sport.

#### Critérios de Aceitação
- Total inicial igual a R$ 40.000.
- Nenhum adicional é incluído sem seleção do cliente.

### CT04 - Alterar a cor exterior sem alterar o preço

#### Objetivo
Verificar a seleção das cores exteriores disponíveis e garantir que a cor não altera o preço.

#### Pré-Condições
- Cliente está no configurador com a configuração padrão.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Selecionar Midnight Black. | A seleção visual e a imagem do veículo refletem Midnight Black. |
| 2 | Conferir o preço. | O preço permanece R$ 40.000. |
| 3 | Selecionar Lunar White. | A seleção visual e a imagem refletem Lunar White; o preço continua R$ 40.000. |

#### Resultados Esperados
- A cor selecionada é refletida no configurador sem adicional de preço.

#### Critérios de Aceitação
- As três cores disponíveis podem ser selecionadas.
- A alteração da cor exterior não modifica o total.

### CT05 - Aplicar e remover o adicional das rodas Sport

#### Objetivo
Validar o adicional de R$ 2.000 das rodas Sport e a reversão ao selecionar Aero.

#### Pré-Condições
- Preço base de R$ 40.000 no configurador.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Selecionar Sport Wheels. | O visual das rodas muda e o total passa para R$ 42.000. |
| 2 | Selecionar Aero Wheels. | O visual volta para Aero e o total retorna para R$ 40.000. |

#### Resultados Esperados
- O adicional de Sport é aplicado uma única vez e removido ao voltar para Aero.

#### Critérios de Aceitação
- Sport acrescenta exatamente R$ 2.000.
- Aero não acrescenta valor.

### CT06 - Adicionar e remover cada opcional

#### Objetivo
Validar o preço individual dos opcionais e o comportamento de alternância.

#### Pré-Condições
- Cliente está no configurador com total de R$ 40.000.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Marcar Precision Park. | O opcional fica selecionado e o total passa para R$ 45.500. |
| 2 | Desmarcar Precision Park. | O opcional fica desmarcado e o total retorna para R$ 40.000. |
| 3 | Marcar Flux Capacitor. | O opcional fica selecionado e o total passa para R$ 45.000. |
| 4 | Desmarcar Flux Capacitor. | O opcional fica desmarcado e o total retorna para R$ 40.000. |

#### Resultados Esperados
- Cada opcional altera o total somente enquanto estiver selecionado.

#### Critérios de Aceitação
- Precision Park acrescenta R$ 5.500.
- Flux Capacitor acrescenta R$ 5.000.
- Marcar e desmarcar não duplica nem mantém indevidamente o adicional.

### CT07 - Combinar rodas Sport e os dois opcionais

#### Objetivo
Validar a soma correta de adicionais quando todos são selecionados.

#### Pré-Condições
- Cliente está no configurador com preço base de R$ 40.000.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Selecionar rodas Sport. | O total aumenta para R$ 42.000. |
| 2 | Marcar Precision Park. | O total aumenta para R$ 47.500. |
| 3 | Marcar Flux Capacitor. | O total final passa para R$ 52.500. |

#### Resultados Esperados
- O resumo apresenta todos os adicionais e o total de R$ 52.500.

#### Critérios de Aceitação
- O total é a soma de R$ 40.000 + R$ 2.000 + R$ 5.500 + R$ 5.000.

### CT08 - Preservar a configuração ao avançar para o checkout

#### Objetivo
Confirmar que a configuração escolhida é refletida no resumo do checkout.

#### Pré-Condições
- Cliente pode acessar `/configure`.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Selecionar Midnight Black, rodas Sport e os dois opcionais. | As escolhas aparecem no configurador e o total é R$ 52.500. |
| 2 | Acionar “Monte o Seu”. | O checkout é aberto. |
| 3 | Conferir imagem, cor, rodas, opcionais e total no resumo. | O resumo corresponde às escolhas anteriores e mantém os preços corretos. |

#### Resultados Esperados
- A configuração é mantida entre configurador e checkout.

#### Critérios de Aceitação
- Nenhuma escolha é perdida ao navegar para `/order`.
- O total de venda no checkout corresponde ao total configurado.

### CT09 - Criar pedido válido com pagamento à vista

#### Objetivo
Validar o fluxo feliz de checkout à vista e criação do pedido.

#### Pré-Condições
- Supabase de teste acessível.
- Cliente possui dados sintéticos válidos e uma loja disponível.
- Configuração válida selecionada.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Preencher nome, sobrenome, email, telefone e CPF válidos. | Os campos aceitam os dados conforme as máscaras/formato apresentados. |
| 2 | Selecionar uma loja de retirada e aceitar os termos. | A loja fica selecionada e o aceite fica marcado. |
| 3 | Manter “À Vista” e confirmar o pedido. | O pedido é criado sem chamada de análise de crédito e o cliente segue à confirmação. |
| 4 | Conferir o número do pedido e o resumo. | É exibido um número no formato `VLO-` seguido de seis caracteres e o total à vista da configuração. |

#### Resultados Esperados
- O pedido fica persistido com cliente, configuração, forma de pagamento e status.
- A configuração é reiniciada após a criação bem-sucedida.

#### Critérios de Aceitação
- Pedido criado uma única vez.
- Pagamento à vista não depende do serviço de crédito.
- Número exibido pode ser usado na consulta de pedidos.

### CT10 - Impedir envio do checkout com campos obrigatórios vazios

#### Objetivo
Validar as mensagens e a interrupção do envio quando dados obrigatórios estão ausentes.

#### Pré-Condições
- Cliente está no checkout.
- Nenhum dado pessoal foi preenchido; termos não aceitos e loja não selecionada.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Acionar “Confirmar Pedido” sem preencher o formulário. | O envio é bloqueado e o cliente permanece no checkout. |
| 2 | Conferir nome, sobrenome, email, telefone, CPF, loja e termos. | Cada dado ausente ou não aceito apresenta validação correspondente. |
| 3 | Verificar a lista de pedidos de teste. | Nenhum pedido novo é criado. |

#### Resultados Esperados
- Campos obrigatórios impedem a criação até serem corrigidos.

#### Critérios de Aceitação
- A validação acontece antes da chamada de crédito ou da gravação.
- As mensagens de erro identificam os campos que precisam de correção.

### CT11 - Rejeitar nome ou sobrenome abaixo do tamanho mínimo

#### Objetivo
Validar o tamanho mínimo definido para nome e sobrenome.

#### Pré-Condições
- Checkout aberto e demais campos preenchidos corretamente.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Informar um caractere no campo Nome e preencher o restante do formulário. | O checkout informa que o nome deve ter pelo menos dois caracteres e não cria o pedido. |
| 2 | Corrigir o Nome e informar um caractere no Sobrenome. | O checkout informa que o sobrenome deve ter pelo menos dois caracteres e não cria o pedido. |
| 3 | Corrigir ambos para pelo menos dois caracteres e enviar. | A validação desses campos é aprovada. |

#### Resultados Esperados
- Nome e sobrenome inválidos impedem a criação do pedido.

#### Critérios de Aceitação
- Nome e sobrenome exigem no mínimo dois caracteres.
- Erro é removido após correção do campo.

### CT12 - Rejeitar email, telefone ou CPF incompletos/inválidos

#### Objetivo
Validar formato de email e preenchimento mínimo dos campos com máscara.

#### Pré-Condições
- Checkout aberto.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Informar email sem formato válido e tentar enviar. | O checkout exibe “Email inválido” ou mensagem equivalente e não cria pedido. |
| 2 | Informar telefone incompleto e tentar enviar. | O checkout exibe “Telefone inválido” ou mensagem equivalente e não cria pedido. |
| 3 | Informar CPF incompleto e tentar enviar. | O checkout exibe “CPF inválido” ou mensagem equivalente e não cria pedido. |
| 4 | Corrigir os três campos para valores de teste completos e válidos. | As mensagens correspondentes desaparecem. |

#### Resultados Esperados
- Email deve respeitar formato de endereço; telefone e CPF devem estar completos.

#### Critérios de Aceitação
- Formatos incompletos não permitem criar pedido.
- A máscara não substitui a validação de domínio do CPF: validar dígitos verificadores é uma regra desejável, mas não está implementada no código e deve ser confirmada pelo negócio.

### CT13 - Exigir loja de retirada e aceite dos termos

#### Objetivo
Confirmar que loja e aceite são obrigatórios no checkout.

#### Pré-Condições
- Demais campos do formulário preenchidos corretamente.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Deixar loja sem seleção, aceitar os termos e enviar. | O checkout solicita a seleção de uma loja e não cria pedido. |
| 2 | Selecionar uma loja, desmarcar os termos e enviar. | O checkout solicita o aceite dos termos e não cria pedido. |
| 3 | Selecionar loja e aceitar os termos. | As duas validações são resolvidas. |

#### Resultados Esperados
- Nenhum pedido é criado sem loja e aceite.

#### Critérios de Aceitação
- A loja precisa pertencer à lista apresentada.
- O aceite dos termos é obrigatório.

### CT14 - Calcular financiamento em 12 parcelas com juros compostos

#### Objetivo
Verificar parcelas, total financiado e juros segundo a regra de produto.

#### Pré-Condições
- Checkout com preço conhecido e configuração válida.
- Usar preço de R$ 40.000 e entrada de R$ 0 para o cálculo de referência.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Selecionar “Financiamento”. | O checkout apresenta 12 parcelas, taxa de 2% a.m. e resumo do financiamento. |
| 2 | Manter entrada em R$ 0. | O saldo financiado é R$ 40.000. |
| 3 | Conferir parcela, total financiado e juros totais usando a fórmula acordada de juros compostos. | Os valores exibidos correspondem a 12 parcelas calculadas à taxa mensal de 2%, com arredondamento consistente em centavos. |

#### Resultados Esperados
- O cliente vê a quantidade de parcelas, valor por parcela, saldo financiado, total e juros totais antes de confirmar.

#### Critérios de Aceitação
- São exatamente 12 parcelas.
- A taxa aplicada é 2% ao mês.
- O cálculo usa juros compostos conforme a fórmula aprovada pelo negócio, não acréscimo simples de 2% sobre cada fração do saldo.
- **Divergência atual:** o checkout usa `(saldo / 12) * 1,02`; este cenário deve falhar até o cálculo ser corrigido.

### CT15 - Atualizar o financiamento conforme valor de entrada e limite

#### Objetivo
Validar o recálculo do saldo financiado e o intervalo permitido para a entrada.

#### Pré-Condições
- Configuração no valor de R$ 40.000 e financiamento selecionado.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Informar entrada de R$ 0. | Saldo financiado permanece R$ 40.000. |
| 2 | Informar entrada de R$ 10.000. | Saldo financiado passa para R$ 30.000 e parcelas são recalculadas. |
| 3 | Informar entrada de R$ 40.000. | Saldo financiado passa para R$ 0 e não há valor de juros indevido. |
| 4 | Tentar informar valor abaixo de zero ou acima do preço. | O valor é rejeitado ou limitado; não deve ser possível confirmar financiamento com entrada fora do intervalo de R$ 0 a R$ 40.000. |

#### Resultados Esperados
- Alterar a entrada atualiza imediatamente parcelas, total financiado e juros.

#### Critérios de Aceitação
- Entrada mínima igual a zero e máxima igual ao total da configuração.
- Valor financiado nunca é negativo.
- Validar que o limite também seja aplicado ao confirmar, não apenas pelo controle visual do navegador.

### CT16 - Aprovar financiamento com score acima de 700

#### Objetivo
Validar o resultado aprovado para score superior a 700.

#### Pré-Condições
- Ambiente de crédito de teste responde score 701 para um CPF de teste.
- Checkout válido, financiamento selecionado e entrada abaixo de 50%.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Preencher os dados e confirmar o pedido financiado. | O sistema consulta o score do CPF de teste. |
| 2 | Aguardar o processamento. | O pedido é criado com status `APROVADO`. |
| 3 | Conferir a confirmação. | A mensagem informa aprovação e apresenta o número do pedido. |

#### Resultados Esperados
- Score 701 é classificado como aprovado.

#### Critérios de Aceitação
- A decisão usa o score retornado pelo serviço.
- O pedido aprovado pode ser localizado pelo número gerado.

### CT17 - Classificar score exatamente 700 sem entrada de 50%

#### Objetivo
Validar o limite superior da faixa “em análise” sem ativar a exceção de entrada.

#### Pré-Condições
- Ambiente de crédito de teste responde score 700.
- Entrada inferior a 50% do total.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Confirmar um pedido financiado com o CPF de teste e entrada inferior a 50%. | A análise retorna score 700. |
| 2 | Conferir o status registrado. | O pedido fica `EM_ANALISE`. |

#### Resultados Esperados
- Score 700 pertence à faixa de 501 a 700.

#### Critérios de Aceitação
- Score 700 não é classificado como aprovado pela regra de score isolada.
- A confirmação deve exibir “Em análise”, não “Crédito Reprovado”.

### CT18 - Classificar score exatamente 501 como em análise

#### Objetivo
Validar o limite inferior da faixa de análise.

#### Pré-Condições
- Ambiente de crédito de teste responde score 501.
- Entrada inferior a 50%.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Confirmar o pedido financiado com os dados de teste. | A análise retorna score 501. |
| 2 | Consultar o status final. | O pedido fica `EM_ANALISE`. |

#### Resultados Esperados
- Score 501 é incluído na faixa em análise.

#### Critérios de Aceitação
- O limite 501 não é tratado como reprovado.
- A confirmação apresenta mensagem de análise pendente.

### CT19 - Reprovar score exatamente 500

#### Objetivo
Validar o limite superior da faixa de reprovação.

#### Pré-Condições
- Ambiente de crédito de teste responde score 500.
- Entrada inferior a 50%.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Confirmar o pedido financiado com os dados de teste. | A análise retorna score 500. |
| 2 | Conferir o status final. | O pedido fica `REPROVADO`. |
| 3 | Conferir a confirmação. | A mensagem informa reprovação e não apresenta o resultado como aprovado. |

#### Resultados Esperados
- Score 500 é reprovado quando não há exceção de entrada.

#### Critérios de Aceitação
- Score <= 500 é classificado como `REPROVADO`.

### CT20 - Aprovar automaticamente com entrada igual ou superior a 50%

#### Objetivo
Verificar que a entrada de pelo menos metade do total prevalece sobre score baixo.

#### Pré-Condições
- Preço de configuração conhecido em R$ 40.000.
- Ambiente de crédito de teste pode retornar scores 500 e 700 em tentativas independentes.
- Entrada de R$ 20.000 (50% exatos) ou superior, sem exceder o preço.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Selecionar financiamento e informar entrada de R$ 20.000. | A entrada corresponde a 50% do total. |
| 2 | Confirmar um pedido com CPF de teste que retorne score 500. | A consulta de crédito é concluída e o pedido fica `APROVADO`. |
| 3 | Iniciar uma tentativa independente com a mesma configuração e entrada, usando CPF de teste que retorne score 700. | A consulta de crédito é concluída e o pedido também fica `APROVADO`. |
| 4 | Conferir os dois resultados na consulta de pedidos. | Ambos os pedidos apresentam status `APROVADO`. |

#### Resultados Esperados
- Entrada de pelo menos 50% aprova automaticamente e ignora a faixa do score.

#### Critérios de Aceitação
- O limite de 50% é inclusivo.
- A mesma regra deve prevalecer inclusive no limite de score 700.
- **Divergência atual:** o código aplica a exceção somente a score < 700; score 700 com entrada >= 50% fica em análise.

### CT21 - Tratar falha ou resposta inválida da análise de crédito

#### Objetivo
Confirmar que falhas externas não criam um pedido com status incorreto.

#### Pré-Condições
- Ambiente de teste permite simular indisponibilidade, erro HTTP ou resposta sem score numérico.
- Checkout preenchido corretamente com financiamento.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Simular erro ou resposta inválida do serviço de crédito. | A função retorna erro ou resposta sem score numérico. |
| 2 | Confirmar o pedido. | O checkout apresenta mensagem de falha de análise e interrompe o processamento. |
| 3 | Consultar a base de teste. | Nenhum pedido financiado é criado sem decisão válida de crédito. |

#### Resultados Esperados
- O cliente permanece no checkout e pode tentar novamente após a recuperação do serviço.

#### Critérios de Aceitação
- Não converter falha de integração em aprovação ou reprovação.
- Não persistir pedido financiado sem score válido.

### CT22 - Exibir confirmação de pedido aprovado

#### Objetivo
Verificar conteúdo da confirmação para pedido aprovado.

#### Pré-Condições
- Pedido aprovado criado com sucesso.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Finalizar o fluxo com status `APROVADO`. | A página de confirmação é exibida. |
| 2 | Conferir status, número, cliente, email, loja e resumo do veículo. | Os dados correspondem ao pedido criado. |
| 3 | Acionar “Consultar Pedido”. | A rota `/lookup` é aberta. |
| 4 | Acionar “Configurar Outro”. | A rota `/configure` é aberta com configuração reiniciada após criação bem-sucedida. |

#### Resultados Esperados
- A confirmação aprovada apresenta o número e os dados essenciais do pedido.

#### Critérios de Aceitação
- Mensagem e ícone indicam aprovação.
- Os dois controles de navegação levam aos destinos corretos.

### CT23 - Exibir confirmação de pedido reprovado

#### Objetivo
Verificar comunicação correta para um pedido reprovado por crédito.

#### Pré-Condições
- Pedido financiado de teste criado com status `REPROVADO`.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Concluir o pedido com score <= 500 e entrada abaixo de 50%. | O pedido é criado com status `REPROVADO`. |
| 2 | Conferir a mensagem da confirmação. | A tela informa reprovação sem indicar que o crédito foi aprovado. |
| 3 | Conferir o número do pedido e o caminho para consulta. | O número é exibido e pode ser usado na consulta. |

#### Resultados Esperados
- Cliente recebe resultado reprovado e orientação de próximo passo coerente.

#### Critérios de Aceitação
- A confirmação não deve dizer “Pedido Aprovado!”.
- Status deve coincidir com o pedido persistido.

### CT24 - Exibir confirmação específica para pedido em análise

#### Objetivo
Garantir que `EM_ANALISE` não seja apresentado como reprovação.

#### Pré-Condições
- Pedido de teste criado com status `EM_ANALISE`.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Concluir pedido com score entre 501 e 700 e entrada abaixo de 50%. | O pedido é criado com status `EM_ANALISE`. |
| 2 | Conferir título, ícone e instrução da confirmação. | A tela informa que a análise está pendente/em andamento. |
| 3 | Conferir o status na consulta do mesmo pedido. | A consulta também mostra `EM_ANALISE`. |

#### Resultados Esperados
- O status em análise é consistente entre confirmação e consulta.

#### Critérios de Aceitação
- `EM_ANALISE` não pode ser rotulado como “Crédito Reprovado”.
- **Divergência atual:** a tela de sucesso trata todo status diferente de `APROVADO` como reprovado.

### CT25 - Acessar diretamente a confirmação sem pedido no estado de navegação

#### Objetivo
Validar o comportamento ao abrir ou atualizar `/success` sem dados do pedido.

#### Pré-Condições
- Nenhum pedido foi encaminhado pelo checkout na sessão atual.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Acessar diretamente `/success` ou atualizar a página sem estado de navegação. | O app não apresenta dados de pedido inexistentes. |
| 2 | Observar a navegação final. | O cliente é encaminhado à landing page ou a uma tela equivalente de ausência de pedido. |

#### Resultados Esperados
- A confirmação não exibe dados vazios ou pertencentes a outro pedido.

#### Critérios de Aceitação
- Nenhum pedido é criado ou exibido por acesso direto.
- O comportamento atual esperado pelo código é redirecionamento para `/`.

### CT26 - Consultar pedido existente pelo número

#### Objetivo
Validar a consulta de um pedido existente e a apresentação de seus dados.

#### Pré-Condições
- Existe pedido no ambiente de teste com número conhecido.
- Banco Supabase de teste está acessível.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Acessar `/lookup`. | O formulário solicita o número do pedido. |
| 2 | Informar o número conhecido e acionar “Buscar Pedido”. | O sistema consulta o pedido. |
| 3 | Conferir status, número, veículo, cliente e pagamento. | Os detalhes exibidos correspondem aos dados persistidos. |
| 4 | Repetir com letras minúsculas e espaços externos, se aceitos pela interface. | A busca normaliza o número removendo espaços externos e convertendo para maiúsculas. |

#### Resultados Esperados
- O pedido correto é localizado pelo `order_number`.

#### Critérios de Aceitação
- O status exibido corresponde ao status persistido.
- O resultado mostra mensagem e dados associados ao pedido encontrado.
- Registrar como divergência se dados não persistidos (interior, loja ou parcela) forem exibidos como se fossem confiáveis.

### CT27 - Exibir mensagem para número de pedido inexistente

#### Objetivo
Validar o fluxo negativo quando nenhum pedido corresponde ao número informado.

#### Pré-Condições
- Usar número aleatório no formato de pedido que não exista no ambiente.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Informar o número inexistente e buscar. | Nenhum pedido é apresentado. |
| 2 | Conferir a mensagem de retorno. | A tela informa “Pedido não encontrado” e orienta verificar o número. |
| 3 | Informar depois um número válido e buscar novamente. | A mensagem anterior é removida e o pedido válido é exibido. |

#### Resultados Esperados
- A busca distingue registro ausente de um pedido encontrado.

#### Critérios de Aceitação
- Mensagem de não encontrado é clara.
- Uma nova consulta válida não mantém o erro anterior.

### CT28 - Bloquear busca de pedido com campo vazio ou espaços

#### Objetivo
Verificar a obrigatoriedade do número antes de iniciar uma consulta.

#### Pré-Condições
- Cliente está na página `/lookup`.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Manter o campo vazio. | O botão “Buscar Pedido” permanece desabilitado. |
| 2 | Informar somente espaços. | O botão permanece desabilitado e nenhuma consulta é enviada. |
| 3 | Informar número não vazio. | O botão fica habilitado para permitir a busca. |

#### Resultados Esperados
- Não é possível iniciar consulta sem `order_number` significativo.

#### Critérios de Aceitação
- Campo vazio e valor após `trim()` vazio mantêm a busca desabilitada.
- Nenhuma chamada de consulta é feita nos dois primeiros estados.

### CT29 - Acessar as jornadas disponíveis como cliente comum

#### Objetivo
Registrar o comportamento de acesso aplicável ao único perfil informado.

#### Pré-Condições
- Cliente sem conta ou sessão autenticada.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Acessar a landing page e seguir para `/configure`. | O cliente consegue iniciar uma configuração sem autenticação. |
| 2 | Acessar `/lookup`. | O formulário público de consulta é exibido e requer um número para pesquisar. |
| 3 | Verificar se há opções de administração ou telas exclusivas de outro perfil. | Nenhuma função de outro perfil é apresentada, pois não há perfis adicionais implementados. |

#### Resultados Esperados
- O perfil Cliente usa as jornadas públicas previstas.

#### Critérios de Aceitação
- Não exigir login para as jornadas públicas descritas.
- Permissões por perfil são não aplicáveis até o produto implementar autenticação/roles.
- A política RLS pública atual não restringe a leitura no banco ao `order_number`; registrar como risco funcional/de acesso para decisão, sem ampliar este caso para teste de segurança avançado.

### CT30 - Desmarcar opcionais e manter o preço base no checkout

#### Objetivo
Validar o cálculo acumulado dos opcionais, a remoção dos adicionais ao desmarcá-los e a persistência da configuração sem opcionais ao avançar para o checkout.

#### Pré-Condições
- Cliente está no configurador com uma configuração limpa.
- Rodas Aero estão selecionadas e o preço inicial é R$ 40.000.
- Ambos os opcionais estão desmarcados.

#### Passos

| Id | Ação | Resultado Esperado |
|----|------|--------------------|
| 1 | Conferir o preço inicial e o estado dos opcionais. | O total é R$ 40.000 e Precision Park e Flux Capacitor estão desmarcados. |
| 2 | Marcar Precision Park. | O total aumenta para R$ 45.500. |
| 3 | Marcar Flux Capacitor. | O total acumulado aumenta para R$ 50.500. |
| 4 | Desmarcar Precision Park. | O total é recalculado para R$ 45.000, mantendo apenas Flux Capacitor. |
| 5 | Desmarcar Flux Capacitor. | Ambos ficam desmarcados e o total retorna para R$ 40.000. |
| 6 | Acionar “Monte o Seu”. | A rota `/order` abre sem perder o estado final da configuração. |
| 7 | Conferir o resumo do checkout. | O total permanece R$ 40.000 e nenhum opcional é listado. |

#### Resultados Esperados
- Cada opcional altera o preço somente enquanto está marcado.
- Após remover os dois opcionais, o checkout recebe configuração sem opcionais e preço base.

#### Critérios de Aceitação
- Precision Park acrescenta R$ 5.500 e Flux Capacitor acrescenta R$ 5.000.
- O total intermediário com ambos selecionados é R$ 50.500.
- O total final após desmarcar ambos é R$ 40.000.
- O checkout não exibe adicionais removidos e mantém o total de R$ 40.000.

## Cobertura e Limitações

- Os casos cobrem fluxos felizes, negativos, campos obrigatórios, preços, crédito, confirmação, consulta e perfil Cliente.
- CT14, CT17, CT20 (variação com score 700) e CT24 devem evidenciar as divergências conhecidas da implementação, não ser reescritos para aceitar o resultado incorreto.
- Cenários de crédito precisam de respostas determinísticas do sandbox; sem isso, score e resultados não podem ser validados de modo confiável.
- A seleção de interior não é testável como operação do cliente até existir controle de interface e persistência compatível.
- Não há fluxo de autenticação ou outros perfis para validar autorização diferenciada.
- Este documento é um plano manual de testes funcionais; não cria automação Playwright, testes de performance, carga ou segurança avançada.