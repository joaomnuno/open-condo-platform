# Avaliação de bases open source para uma app simples de gestão de condomínios em português

## Resumo executivo

A conclusão principal é esta: **o repositório público `open-condo-software/condo` é uma excelente referência de produto, mas é uma base fraca para adoção open-source “sem fricção”**, porque o monorepo público depende de muitos submódulos Git apontados para repositórios que, do lado público, devolvem `404` ou falham por falta de permissões. Ao mesmo tempo, o projeto está claramente ativo e maduro do ponto de vista funcional: tem licença MIT, mais de 16 mil commits no histórico público, centenas de estrelas/forks, releases frequentes e documentação de arranque relativamente completa. Em resumo: **bom para estudar e extrair ideias/modelos; arriscado para usar como base OSS diretamente a partir do repositório “main”**. citeturn46view0turn45view0turn13search0turn11view0turn41view0

Se o objetivo é **criar um produto próprio, em português, com licença permissiva e sem ficar preso aos submódulos privados**, a melhor base que encontrei é **`open-condo-software/open-condo-platform`**: é público, MIT, não expõe `.gitmodules` no snapshot público, mantém a app principal `condo` e os pacotes partilhados, e preserva o alinhamento funcional com o produto Condo. O custo é a complexidade: continua a ser um monorepo Node/TypeScript/Keystone/Next com PostgreSQL e Redis/Valkey, portanto não é uma “app simples” no sentido operacional. citeturn20view0turn21view0turn22view0turn23view0turn23view1

O **openMAINT é realmente open source**, sob **AGPL**, com downloads oficiais em `openmaint.org`/SourceForge, mas a experiência pública é mais de **artefactos de release** do que de repositório Git público claramente atualizado. Além disso, o produto é orientado a facility/property management corporativo, baseado em CMDBuild, e parece **grande demais para um condomínio português pequeno de 6–30 frações**. Juridicamente não há lock-in proprietário; operacionalmente há **risco de lock-in prático** porque a equipa da PAT srl aparece como o principal centro de competência e suporte. citeturn17search3turn17search6turn18search1turn17search0turn17search8

Para um cenário muito pragmático, eu separaria a decisão em dois trilhos. **Trilho produto**: forkar `open-condo-platform` e reduzir agressivamente o escopo para um MVP português. **Trilho operação imediata para a tua mãe**: se a prioridade for pôr algo a funcionar depressa, a opção mais segura e simples que encontrei é **Dolibarr**; se o foco for faturação pura com baixo atrito, **InvoicePlane**; se o foco for tickets/reclamações, **GLPI**. Entre estas, **Dolibarr** é a melhor base “all-round” para pequenos condomínios porque já traz propostas/orçamentos, faturas, pagamentos, tickets/help desk, intervenções/manutenção e gestão documental, além de Docker oficial e interface em português. citeturn29search0turn29search2turn29search3turn36search0turn36search2turn34view0turn32search2turn32search3

## Auditoria do repositório Condo

O `open-condo-software/condo` é um **monorepo com Yarn workspaces**, organizado em `apps/*` e `packages/*`. A documentação pública e o ficheiro de agentes descrevem uma arquitetura baseada em **KeystoneJS, Next.js, Apollo GraphQL, PostgreSQL e Redis**, com a app principal `@app/condo` e múltiplas apps complementares. O README público atual pede **Node.js 24.x**, Python para migrações, PostgreSQL 16.4, Redis 6.2 e S3 opcional; também usa Turborepo para orquestração do monorepo. citeturn10search1turn46view0turn23view0turn23view1

Do ponto de vista de maturidade pública, os sinais são fortes: o repositório mostra **355 estrelas, 119 forks, 26 issues abertas, 99 pull requests, 937 releases, com a release mais recente em 10 de junho de 2026**, além de atualização do repositório em 14 de junho de 2026. Isso é consistente com um projeto ativo. O que **não** está claro publicamente é uma lista explícita de maintainers no README; há atividade, mas a governação pública não está tão bem documentada quanto a atividade de release. citeturn10search2turn10search3turn14view0

O maior problema é estrutural: a árvore `apps/` do repositório público mostra muitos itens no formato `nome @ <sha>`, ou seja, **gitlinks de submódulos**, não diretórios normais versionados dentro do monorepo. Entre eles aparecem `accruals-gateway`, `announcements`, `billing-connector`, `callcenter`, `documents`, `debt-management`, `resident-app`, `telephony`, `telephony-ws-api`, `ticket-importer`, `pos-integration`, entre vários outros. Além disso, a raiz também contém `.helm @ <sha>`, que é outro submódulo. citeturn45view0turn46view0

Em Git, isso significa que o superprojeto não contém o conteúdo desses módulos; ele contém apenas um **ponteiro para um commit específico** de outro repositório. Por isso, quando os submódulos não são públicos ou não estão acessíveis, o clone “completo” falha. A documentação oficial do Git deixa claro que `git clone --recurse-submodules` ou `git submodule update --init --recursive` tenta materializar esses repositórios externos, e o GitHub documenta que erros como `Repository not found` e `Permission denied (publickey)` ocorrem quando o repositório não existe, é privado ou a autenticação SSH não está correta. citeturn15search0turn15search2turn16search0turn16search1turn16search16

A dependência funcional simplificada do projeto pode ser resumida assim. Esta é uma **síntese** do README, do `package.json` de raiz, do `package.json` da app `@app/condo` e da árvore pública do monorepo. citeturn23view0turn23view1turn46view0turn45view0

```mermaid
flowchart LR
    Root["condo monorepo"]
    App["apps/condo"]
    Pkgs["packages/*"]
    Subs["submódulos apps/* e .helm"]
    DB["PostgreSQL"]
    KV["Redis / Valkey"]
    S3["S3 opcional"]
    Auth["OIDC / Passport"]
    Files["uploads / ficheiros"]
    Worker["worker assíncrono"]

    Root --> App
    Root --> Pkgs
    Root --> Subs
    App --> Pkgs
    App --> DB
    App --> KV
    App --> S3
    App --> Auth
    App --> Files
    App --> Worker
```

A tabela abaixo resume os **submódulos mais relevantes** para a auditoria prática. Onde indico “`404 público`”, isso quer dizer que o URL público testado devolveu 404; externamente, isso deve ser tratado como **privado ou removido**. Em alguns casos, o próprio issue público do projeto já mostra o erro durante o clone. citeturn13search0turn11view0turn11view2turn41view0turn41view1turn41view2turn41view3turn42view0turn42view1turn42view2turn42view3turn44view0turn44view1turn44view2turn44view3turn45view0

| Submódulo / repo | Finalidade provável | Estado público | Remediação prática |
|---|---|---|---|
| `.helm` / `infrastructure-condo` | infra/Helm/deploy | `404 público`; issue público mostra falha direta no clone citeturn13search0turn11view3 | **Não usar este repo como ponto de partida OSS**; substituir por fork interno com charts próprios **ou** migrar para `open-condo-platform` |
| `apps/announcements` / `condo-announcements` | anúncios/notificações | `404 público`; aparece na falha do issue e no teste direto citeturn13search0turn11view2turn45view0 | Remover do escopo inicial ou reimplementar como módulo interno simples |
| `apps/billing-connector` / `condo-billing-connector` | conector de billing | `404 público` citeturn41view0turn45view0 | Adiar; para MVP, ficar em faturação manual/CSV/SEPA |
| `apps/callcenter` / `condo-callcenter` | call center | `404 público` citeturn41view1turn45view0 | Fora do MVP de condomínio pequeno |
| `apps/documents` / `condo-documents` | documentos/gestão documental | `404 público` citeturn41view3turn45view0 | Implementar documentos diretamente na app principal com storage S3/local |
| `apps/resident-app` / `condo-resident-app` | portal/app do condómino | `404 público` citeturn41view2turn45view0 | Adiar para fase 2; começar com backoffice responsivo |
| `apps/telephony` / `condo-telephony` | telefonia | `404 público`; issue público mostra erro de clone citeturn13search0turn11view1turn45view0 | Excluir do MVP |
| `apps/telephony-ws-api` / `condo-telephony-ws-api` | API websocket de telefonia | issue público mostra erro de clone; tratar como não público citeturn13search0turn45view0 | Excluir do MVP |
| `apps/ticket-importer` / `condo-ticket-importer` | importação de tickets | issue público mostra erro de clone; tratar como não público citeturn13search0turn45view0 | Substituir por importador CSV simples |
| `apps/pos-integration` / `condo-pos-integration` | integração POS | `404 público` citeturn42view1turn45view0 | Excluir do MVP |
| `apps/address-service` / `condo-address-service` | serviço de moradas | `404 público` no repo isolado, embora exista snapshot público noutra base citeturn42view2turn22view0 | No fork público, usar o snapshot incluído em `open-condo-platform` |
| `apps/dev-portal-api` / `condo-dev-portal-api` | API portal dev | `404 público` no repo isolado, mas snapshot público existe em `open-condo-platform` citeturn42view3turn22view0 | Não prioritário para o MVP |

Os **motivos mais comuns** para falha de submódulos neste ecossistema são cinco. Primeiro, o repositório alvo é privado ou deixou de estar acessível, levando a `Repository not found`. Segundo, a autenticação SSH falha, levando a `Permission denied (publickey)`. Terceiro, alguma plataforma de deploy tenta inicializar submódulos automaticamente, como aconteceu no issue público do CapRover. Quarto, alguém alterou URLs em `.gitmodules` mas não correu `git submodule sync --recursive`. Quinto, fez-se clone sem recursão quando os submódulos eram realmente necessários para aquele build. citeturn13search0turn16search0turn16search1turn16search16turn15search0turn15search2

Se queres **reproduzir exatamente** o problema público mais provável, estes comandos são suficientes:

```bash
git clone git@github.com:open-condo-software/condo.git
cd condo
git submodule update --init --recursive
```

Num clone público sem permissões especiais, o esperado é veres erros do tipo `Repository not found` em `.helm` e noutros submódulos, tal como no issue público do CapRover. O problema é confirmado publicamente pelo issue `#6499`. citeturn13search0turn15search2turn16search0

Se **tiveres acesso** a todos os repositórios privados corretos, o fluxo de correção é este:

```bash
ssh -T git@github.com
git clone --recurse-submodules git@github.com:open-condo-software/condo.git
cd condo
git submodule sync --recursive
git submodule update --init --recursive --jobs 8
```

Este é o caminho “certo” segundo a documentação do Git/GitHub: validar SSH, clonar recursivamente, sincronizar URLs de submódulos e inicializá-los/atualizá-los de forma recursiva. citeturn16search21turn15search0turn15search2turn16search1

Se **não tiveres acesso** aos submódulos privados, a correção mais honesta **não** é “insistir no `condo`”. A correção prática é **mudar de base** para o snapshot público:

```bash
git clone https://github.com/open-condo-software/open-condo-platform.git
cd open-condo-platform
docker compose up -d postgresdb redis
yarn install
pip install Django psycopg2-binary
node bin/prepare -f condo
yarn workspace @app/condo dev
```

Isto segue o README público do snapshot exportado, que não expõe `.gitmodules` e preserva a app principal. Se o teu objetivo for mesmo um produto para pequenos condomínios, esta é a base pública correta para trabalhar. citeturn20view0turn21view0turn23view0turn23view1

## Avaliação do openMAINT

O **openMAINT tem código-fonte publicamente disponível em sentido jurídico**, porque o projeto declara licença **GNU Affero GPL**, e os downloads oficiais estão expostos no website oficial e no SourceForge. A página de licença do projeto diz explicitamente que se pode usar, distribuir e editar o openMAINT sob AGPL; a página de downloads remete para artefactos oficiais; e o SourceForge lista ficheiros `.war`, `.sh`, `.zip` e pacotes de recursos. citeturn17search6turn17search3turn18search1turn18search2turn18search3

A nuance importante é esta: **não encontrei um repositório Git público e claramente atualizado como ponto central de desenvolvimento**, mas sim uma experiência pública centrada em releases. O fórum do ecossistema CMDBuild/openMAINT discute exatamente essa lacuna: o público consegue descarregar o código via downloads, mas a visibilidade de um SCM público e atualizado não é o ponto forte do projeto. Portanto, a resposta rigorosa é: **sim, é open source e descarregável; não, não me parece um projeto com experiência pública moderna de “clona o GitHub e contribui amanhã”**. citeturn17search8turn17search3turn18search12

Quanto a **vendor lock-in**, eu classificaria o openMAINT como **baixo juridicamente, médio/alto operacionalmente**. Juridicamente, a AGPL reduz lock-in proprietário porque o código está disponível. Operacionalmente, o site oficial enfatiza que o projeto é mantido pela **PAT srl** e que a equipa deles tem a máxima expertise no código e na arquitetura; isso, somado a uma stack CMDBuild/Tomcat/Java mais pesada, aumenta a dependência prática de consultoria especializada. Para um condomínio português pequeno, isso é sinal de sobrepeso mais do que de vantagem. citeturn17search0turn17search5turn17search14

O meu parecer é que **openMAINT não é a escolha certa** para uma app simples de administração de condomínio em PT-PT para 6–30 frações. É mais forte em inventário, manutenção de instalações, ativos, workflows e dashboards “enterprise” do que em UX leve para administradores não técnicos. Se quiseres ficar no lado “property/facility management enterprise”, ele é sério; se quiseres algo simples para quotas, permilagem, fundo de reserva, queixas, atas e recibos, eu usaria outra base. citeturn18search9turn17search0turn17search3

## Comparação de outras bases

A tabela seguinte cruza **oito bases adicionais** que fazem sentido para este problema. Usei a legenda **✓ = nativo/forte**, **△ = possível mas secundário ou incompleto**, **— = fraco/ausente**. Quando a funcionalidade resulta de uma combinação de módulos e não de uma feature “de condomínio” explícita, marquei como △. citeturn20view0turn35view0turn19search2turn27search0turn28view0turn29search0turn32search0turn34view0

| Projeto | Link | Faturas | Reparações | Orçamentos | Queixas | Documentos | Pagamentos | Idioma / localização | Licença | Complexidade | Recomendado como base |
|---|---|---:|---:|---:|---:|---:|---:|---|---|---|---|
| **open-condo-platform** | GitHub citeturn20view0 | ✓ | ✓ via tickets citeturn20view0 | △ | ✓ via tickets citeturn20view0 | △ | ✓ citeturn20view0 | i18n presente, mas PT-PT público não ficou claramente confirmado | MIT citeturn20view0turn23view0 | Alta | **Sim**: melhor base permissiva e mais próxima do domínio, apesar de pesada |
| **CloudActive/repos-condo** | GitHub citeturn35view0 | ✓ | ✓ | △ | ✓ | △ | ✓ | não confirmado; parece herdar do Condo | MIT citeturn35view0 | Alta | **Não**: fork com 0 stars/0 releases e ainda com `.gitmodules` |
| **paidico/condominio-webapp** | GitHub citeturn19search2 | — | △ ocorrências internas | — | ✓ | — | — | português nativo no README/fluxo citeturn19search2 | MIT citeturn19search2 | Baixa | **Não**: simples demais e muito desatualizado |
| **ERPNext** | GitHub / docs citeturn27search0turn27search20 | ✓ | △ via Issues/Support citeturn36search9turn36search17 | ✓ via Quotation/RFQ citeturn36search1turn36search8 | △ via Issues citeturn36search9 | △ | ✓ citeturn36search1 | sistema de traduções embutido; comunidade PT-BR visível citeturn27search13turn27search1 | GPLv3 citeturn27search20 | Alta | **Talvez**: muito poderoso, mas pesado e copyleft |
| **PropMS** | GitHub citeturn28view0 | ✓ via ERPNext | ✓ manutenção/checklists citeturn19search7turn28view0 | △ | △ | △ | ✓ via ERPNext | herda i18n do ERPNext; módulo em inglês | GPL citeturn28view0 | Alta | **Talvez**: bom encaixe imobiliário, mas stack e licença são pesadas |
| **Dolibarr** | Site / GitHub / Docker citeturn29search0turn29search2turn26search13 | ✓ citeturn29search3turn26search17 | ✓ via Interventions citeturn36search0 | ✓ via proposals/quotes citeturn26search1turn29search14 | ✓ via Tickets citeturn36search2turn36search6 | ✓ ECM/DMS citeturn26search17 | ✓ citeturn29search3 | português oficial disponível citeturn29search3turn29search5 | GPL-3+ citeturn29search0 | Média | **Sim**: melhor compromisso entre cobertura funcional e simplicidade |
| **GLPI** | Site / GitHub / Docker citeturn32search0turn32search2turn32search3 | △ via plugin de invoices/orders citeturn37search10 | ✓ citeturn32search3turn32search11 | — | ✓ citeturn32search3 | ✓ documentos + knowledge base citeturn37search8turn37search0 | — | multi-idioma; pt-BR 100%, pt-PT parcial citeturn32search1turn32search21 | GPL-3.0-or-later citeturn32search4turn32search8 | Média | **Talvez**: excelente para queixas/manutenção, fraco para quotas/faturação |
| **InvoicePlane** | Site / GitHub / Docker | ✓ citeturn34view0turn33search3 | — | ✓ citeturn34view0 | — | △ PDFs/templates | ✓ citeturn34view0 | português disponível citeturn33search4turn33search5 | MIT citeturn34view0 | Baixa/Média | **Talvez**: ótimo para faturação, mas não resolve o condomínio inteiro |

O ranking prático que eu usaria é o seguinte. **Para construir um produto dedicado**: `open-condo-platform` em primeiro, `Dolibarr` em segundo. **Para pôr operação mínima de pé rapidamente**: `Dolibarr` em primeiro, `InvoicePlane` em segundo se o problema principal for só quotas/faturas/recibos, e `GLPI` como complemento se o ponto de dor principal forem reclamações e reparações. citeturn20view0turn29search0turn34view0turn32search3

## Plano de construção e esforço

Se o objetivo é **criar uma app própria simples em PT-PT**, a minha recomendação é: **forkar `open-condo-platform`, mas tratar o projeto como “fonte de domínio e componentes”, não como produto a usar inteiro**. A decisão aqui não é “instalar tudo”; é **reduzir**. A base é boa porque preserva o encaixe do domínio condomínio, a licença MIT e a estrutura pública sem a armadilha dos submódulos do repositório principal. citeturn20view0turn21view0turn22view0

O MVP que faz sentido para pequenos condomínios em Portugal deveria ser muito menor do que o Condo original. Eu incluiria apenas: **frações/unidades**, **proprietários e arrendatários**, **permilagem**, **quotas recorrentes**, **fundo comum de reserva**, **despesas extraordinárias**, **recibos/faturas PDF**, **reclamações com fotos**, **pedidos de reparação**, **anexação de orçamentos de fornecedores**, **arquivo documental**, e **notificações por email**. Deixaria para a fase seguinte apps móveis, marketplace, telephony, integrações POS, call center, mini-apps, IA e serviços externos. Esta redução é coerente com a complexidade observada no monorepo atual e com as áreas que de facto bloqueiam o clone público. citeturn46view0turn45view0turn13search0

A migração técnica que eu faria é esta:  
**passo A**, arrancar sobre `open-condo-platform` e validar boot da app `@app/condo`;  
**passo B**, remover do roadmap tudo o que depende de apps ausentes ou não prioritárias;  
**passo C**, criar um modelo de dados explícito para `Fração`, `Permilagem`, `QuotaTemplate`, `ReserveFundEntry`, `Complaint`, `RepairOrder`, `VendorQuote` e `CondoDocument`;  
**passo D**, fazer importadores CSV/Excel simples a partir dos ficheiros que a tua mãe já tem;  
**passo E**, só depois melhorar UX, recibos e portal do condómino. Isto permite que o produto fique útil cedo, sem tentar “vencer” o monorepo inteiro. citeturn20view0turn23view1turn39view0turn39view1

Os comandos mínimos de arranque do snapshot público são estes:

```bash
git clone https://github.com/open-condo-software/open-condo-platform.git
cd open-condo-platform

docker compose up -d postgresdb redis
yarn install
pip install Django psycopg2-binary

node bin/prepare -f condo
yarn workspace @app/condo dev
```

Isto deriva diretamente do README público do snapshot exportado. citeturn20view0

Para uma derivação mais “enxuta” para piloto, eu usaria um `docker-compose.yml` simples como este no teu fork, para não transportares todo o compose alargado enquanto defines o MVP:

```yaml
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_DB: condo
      POSTGRES_USER: condo
      POSTGRES_PASSWORD: condo
    volumes:
      - pgdata:/var/lib/postgresql/data

  redis:
    image: redis:7

  app:
    build: .
    depends_on:
      - db
      - redis
    environment:
      DATABASE_URL: postgresql://condo:condo@db:5432/condo
      REDIS_URL: redis://redis:6379
      NODE_ENV: production
    ports:
      - "4006:4006"

volumes:
  pgdata:
```

Este snippet é **uma recomendação prática**, não um excerto literal do upstream. O upstream oficial já confirma que a app depende de PostgreSQL e Redis/Valkey, por isso esta simplificação é coerente com a arquitetura observada. citeturn46view0turn43view0

Em termos de UX, eu faria três escolhas desde o primeiro dia. Primeiro, **linguagem de negócio portuguesa**, não linguagem de ERP: “fração”, “quota”, “permilagem”, “fundo de reserva”, “ata”, “convocatória”, “recibo”, “orçamento”. Segundo, **fluxos guiados**: “Emitir quotas do mês”, “Registar pagamento”, “Abrir reclamação”, “Anexar orçamento”, “Enviar aviso”. Terceiro, **muito pouca configuração inicial visível**: um onboarding com 5 passos e defaults já preparados para condomínios pequenos. Isto é mais importante do que “ter mais features”.  

A estratégia de localização deve ser **PT-PT primeiro, PT-BR opcional depois**. No código, eu manteria todos os textos externalizados, usaria um glossário interno e prepararia templates específicos para Portugal: **mapa de permilagem**, **plano anual de quotas**, **aviso de cobrança**, **recibo**, **mapa do fundo comum de reserva**, **ata de assembleia**, **convocatória**, **pedido de orçamento a fornecedor** e **deliberação de obra**. Estes modelos devem ser tratados como **templates administrativos**, não como aconselhamento jurídico; precisam de validação local por quem gere o condomínio.  

Quanto a componentes e bibliotecas, eu recomendaria aproveitar o que o `open-condo-platform` já mostra no `package.json` da app principal antes de introduzir novas peças: **Passport/OIDC** para autenticação, **`pdf-lib`**, **`pdfmake`** e **`carbone`** para PDFs/documentos, **`rc-upload`** e **`aws-sdk`** para uploads/storage, **`react-intl`** para i18n, e a infraestrutura de worker/notificações já existente no projeto. Se quiseres modernizar uploads no front-end, **Uppy** é uma boa substituição open source para dashboards de ficheiros; para notificações multi-canal futuras, **Novu** é uma opção open source conhecida; e `pdf-lib` continua a ser uma escolha forte para recibos e documentos gerados por código. citeturn23view1turn47search1turn47search2turn47search3

A estimativa abaixo assume **equipa de 1–2 developers**, foco num MVP realista e reaproveitamento moderado do upstream. São **estimativas minhas**, não compromissos do upstream.

| Bloco de trabalho | Esforço estimado |
|---|---:|
| Preparar fork, CI, ambiente, arranque local | 4–6 pessoa-dias |
| Cortar escopo e estabilizar modelo de permissões | 3–5 pessoa-dias |
| Modelo de dados PT condomínio | 5–8 pessoa-dias |
| Quotas, permilagem, fundo de reserva, recibos/PDF | 8–12 pessoa-dias |
| Reclamações, reparações, fotos, orçamentos | 6–10 pessoa-dias |
| Documentos e templates administrativos | 4–6 pessoa-dias |
| Importação CSV/Excel e reconciliação manual | 4–6 pessoa-dias |
| Localização PT-PT e simplificação de UX | 4–6 pessoa-dias |
| Testes, piloto e correções | 5–8 pessoa-dias |

**Total provável do MVP: 43–67 pessoa-dias.** Em calendário, isso significa cerca de **5–8 semanas com 2 pessoas** ou **9–13 semanas com 1 pessoa**, desde que o escopo fique realmente apertado.

```mermaid
gantt
    title Roadmap proposto para o MVP
    dateFormat  YYYY-MM-DD
    section Fundação
    Fork e ambiente               :a1, 2026-06-15, 5d
    Corte de escopo               :a2, after a1, 4d
    section Núcleo
    Modelo de dados condomínio    :b1, after a2, 7d
    Quotas e fundo de reserva     :b2, after b1, 8d
    Reclamações e reparações      :b3, after b2, 7d
    section Operação
    PDFs e templates PT           :c1, after b3, 5d
    Importação CSV/Excel          :c2, after c1, 5d
    section Fecho
    UX simplificada e treino      :d1, after c2, 4d
    Piloto com um condomínio      :d2, after d1, 5d
```

Se quiseres uma alternativa mais conservadora para reduzir risco técnico, a decisão boa é: **usar Dolibarr já para operação** e, em paralelo, construir o produto próprio com calma sobre `open-condo-platform`. Isso reduz a pressão do “tem de dar para a tua mãe já amanhã” sem te prender a uma stack enterprise ou a submódulos privados. citeturn29search0turn29search2turn20view0

## Próximos passos e checklist de migração

A minha recomendação final fica assim. **Para produto**: escolhe `open-condo-platform` como base, mas corta-o para um MVP específicamente português. **Para operação rápida**: usa Dolibarr como rede de segurança. **Não** arrancaria de `open-condo-software/condo` diretamente, porque a auditoria pública mostra dependência real de submódulos inacessíveis. **Também não** escolheria openMAINT para este caso, porque a relação custo/complexidade não favorece condomínios pequenos. citeturn20view0turn29search0turn13search0turn17search0

Para ajudar a tua mãe a migrar com o menor atrito possível, eu faria esta checklist curta:

- exportar a lista de **frações**, **proprietários**, **permilagens**, **saldos em dívida** e **pagamentos do último ano** para CSV/Excel;
- reunir os documentos fixos: **ata mais recente**, **regulamento**, **apólice de seguro**, **contratos de manutenção**, **orçamento anual**, **IBAN do condomínio**;
- validar que a soma da permilagem e os valores de quotas batem certo antes da importação;
- definir um saldo inicial explícito para o **fundo comum de reserva**;
- começar com **um único condomínio piloto** de baixa complexidade;
- limitar a formação inicial a quatro tarefas: **emitir quotas**, **registar pagamento**, **abrir ocorrência**, **anexar documento**;
- manter durante 1–2 meses um período de dupla verificação com o método antigo, só para quotas e pagamentos.

As limitações desta pesquisa são objetivas. Eu **não executei** o clone/build localmente; baseei a auditoria em fontes primárias públicas, sobretudo GitHub, docs oficiais, sites oficiais e issues públicos. Além disso, nos submódulos que devolvem `404`, **não é possível distinguir publicamente com segurança entre “privado” e “apagado”**, apenas concluir que **não estão disponíveis publicamente**. Finalmente, os templates administrativos e legais propostos são **modelos operacionais**, não aconselhamento jurídico. citeturn13search0turn16search0turn11view0turn41view0