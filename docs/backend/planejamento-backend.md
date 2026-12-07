# Planejamento do backend do Firmina

**Para quem é este documento:** a equipe que vai construir a API do Firmina.

**Situação atual:** hoje o app guarda tudo no aparelho (`AsyncStorage`, chave `firmina-state`). Por isso compradora, empresa, empreendedora e SEMMU só se enxergam quando usam o mesmo navegador ou celular. O backend resolve isso: os dados passam a ficar num servidor compartilhado e o acesso de cada perfil é controlado.

**Decisão já tomada:** API própria em **Node.js + PostgreSQL**. Este documento só planeja; nada aqui foi construído ainda.

**Conteúdo**
1. [Atores e perfis](#1-atores-e-perfis)
2. [Inventário de botões por perfil](#2-inventário-de-botões-por-perfil)
3. [Casos de uso](#3-casos-de-uso)
4. [Diagrama de classes](#4-diagrama-de-classes)
5. [Relacionamentos (modelo de dados)](#5-relacionamentos-modelo-de-dados)
6. [Requisitos funcionais](#6-requisitos-funcionais)
7. [Requisitos não funcionais](#7-requisitos-não-funcionais)
8. [Tecnologias](#8-tecnologias)
9. [Migração do app e ordem de construção](#9-migração-do-app-e-ordem-de-construção)

---

## 1. Atores e perfis

| Ator | Como é hoje no app | Papel no backend |
|---|---|---|
| Visitante | Vê a tela de boas-vindas e o login | sem login |
| Compradora | Conta pessoa (`role: 'publico'`, sem `company`) | `COMPRADORA` |
| Empresa | Conta com CNPJ (`role: 'publico'`, `company: true`) | `EMPRESA` |
| Empreendedora | Conta validada pela SEMMU (`role: 'empreendedora'`) | `EMPREENDEDORA` |
| Equipe SEMMU | Conta administrativa (`role: 'admin'`) | `SEMMU` |

Regras de papel:
- Toda conta nova nasce como `COMPRADORA` (CPF) ou `EMPRESA` (CNPJ).
- Só a SEMMU transforma uma compradora em `EMPREENDEDORA`, depois de validar o pedido para vender e preencher o cadastro socioeconômico.
- Uma empresa nunca vira empreendedora.

---

## 2. Inventário de botões por perfil

Levantamento feito no código atual:
- `app/index.tsx`
- `components/ProductForm.tsx`
- `components/MarketplaceForms.tsx`
- `components/CommunityForms.tsx`
- `components/SellerRegistrationForm.tsx`
- `components/ProductReviews.tsx`
- `components/SemmuMap.tsx`
- `components/WelcomeScreen.tsx`

Botões que só mudam de tela ou abrem e fecham janelas não chamam o backend. Eles aparecem marcados como **navegação**.

A coluna **RF** liga cada botão a um requisito funcional da seção 6.

### 2.1 Visitante (sem login)

| Tela | Botão | O que faz hoje | Operação no backend | RF |
|---|---|---|---|---|
| Boas-vindas | Entrar ou criar conta | Vai para o login | navegação | — |
| Login | Entrar | Confere e-mail e senha no aparelho | `POST /auth/login` | RF01 |
| Login | Criar conta | Abre o formulário de cadastro | navegação | — |
| Criar conta | Pessoa / Empresa | Escolhe CPF ou CNPJ | — | RF02 |
| Criar conta | Criar conta | Valida o documento e cria a conta local | `POST /auth/register` | RF02 |
| Login | Esqueci minha senha | Aviso de demonstração | `POST /auth/password-reset` | RF03 |
| Login | Entrar como … (contas de demonstração) | Entra sem senha digitada | só em ambiente de demonstração | RF04 |
| Login | Restaurar conta de demonstração | Desfaz a exclusão local | só em ambiente de demonstração | RF04 |
| Login | Voltar para a página inicial | Volta às boas-vindas | navegação | — |

### 2.2 Compradora

| Tela | Botão | O que faz hoje | Operação no backend | RF |
|---|---|---|---|---|
| Barra inferior | Início, Catálogo, Eventos, Parcerias, Chat, Perfil | Troca de aba | navegação | — |
| Topo | Abrir perfil (foto) | Vai ao Perfil | navegação | — |
| Início / Catálogo | Para mim / Para um evento | Troca o modo de compra | filtros de `GET /products` | RF10 |
| Início / Catálogo | Data do evento, Participantes | Filtram ofertas e calculam estimativa | `GET /products?forEvents=true&people=N` | RF10, RF11 |
| Início / Catálogo | Montar o café para N pessoas / Escolher lembranças… | Atalhos de categoria | filtro de categoria | RF10 |
| Início / Catálogo | Todas / Artesanato / Gastronomia | Filtra por categoria | `GET /products?category=` | RF10 |
| Início | Faixa "Seleção da SEMMU" | Mostra a coleção da estação | `GET /collections/active` | RF33 |
| Cartão de produto | Ver detalhes / chamada do produto | Abre o detalhe | `GET /products/:id` | RF12 |
| Detalhe do produto | Conversar com [vendedora] | Abre o chat com mensagem pronta | `POST /conversations` | RF20 |
| Detalhe do produto | Combinar retirada com [vendedora] | Igual, com dados da feira | `POST /conversations` | RF20, RF41 |
| Detalhe do produto | Informar data e pessoas | Volta ao catálogo | navegação | — |
| Detalhe do produto | Avaliar produto / Editar minha avaliação | Abre o formulário de nota | — | RF15 |
| Detalhe do produto | Estrelas 1–5, Salvar avaliação | Grava a nota e o comentário | `PUT /products/:id/reviews/me` | RF15 |
| Detalhe do produto | Fechar | Fecha a janela | navegação | — |
| Início | Ver eventos | Vai a Eventos | navegação | — |
| Eventos | Ver o que posso retirar na feira | Filtra produtos com retirada confirmada | `GET /events/:id/pickups` | RF41 |
| Catálogo (feira) | Ver todo o catálogo | Sai do filtro da feira | navegação | — |
| Chat | Conversa (lista) | Abre a conversa | `GET /conversations/:id/messages` | RF21 |
| Chat | Enviar | Envia a mensagem | `POST /conversations/:id/messages` | RF21 |
| Chat | Continuar no WhatsApp | Abre `wa.me` com a primeira mensagem | lê `whatsapp` do perfil da vendedora | RF22 |
| Parcerias | (lista "Quem já apoia") | Mostra parceiras | `GET /partnerships?status=ativa` | RF52 |
| Perfil | Quero vender pelo Firmina | Abre o pedido para vender | — | RF30 |
| Pedido para vender | Enviar pedido | Registra o pedido | `POST /seller-requests` | RF30 |
| Perfil | Sair da conta | Sai | `POST /auth/logout` | RF05 |
| Perfil | Excluir conta, Confirmar exclusão | Apaga a conta e os dados | `DELETE /users/me` | RF06 |

### 2.3 Empresa

Tem tudo o que a compradora tem (seção 2.2), menos "Quero vender pelo Firmina". A opção "Para mim" aparece como "Para a empresa". Além disso:

| Tela | Botão | O que faz hoje | Operação no backend | RF |
|---|---|---|---|---|
| Início | Fazer pedido para empresa | Abre o formulário | — | RF31 |
| Pedido para empresa | Ocasião, Quantas pessoas, Data, Orçamento, Artesanato/Gastronomia, Observações | Campos do pedido | validação no servidor | RF31 |
| Pedido para empresa | Enviar pedido à SEMMU | Registra o pedido | `POST /corporate-orders` | RF31 |
| Parcerias | (lista "Pedidos da sua empresa") | Mostra o andamento | `GET /corporate-orders?mine=true` | RF32 |
| Início / Parcerias | Parceria institucional / Quero fazer parte | Vai à tela de parceria | navegação | — |
| Parceria com a SEMMU | Ver canais de contato da SEMMU | Abre o site da SEMMU | link externo | — |
| Parceria com a SEMMU | Abrir chamado, Enviar proposta | Registra a proposta | `POST /partnerships` | RF50 |
| Parceria com a SEMMU | Excluir chamado | Remove a proposta | `DELETE /partnerships/:id` | RF51 |

### 2.4 Empreendedora

| Tela | Botão | O que faz hoje | Operação no backend | RF |
|---|---|---|---|---|
| Barra inferior | Início, Produtos, Eventos, Chat, Perfil | Troca de aba | navegação | — |
| Início | Completar perfil | Vai ao Perfil | navegação | — |
| Início | Responder à SEMMU | Abre a conversa com a SEMMU sobre um pedido | `GET /conversations/:id` | RF21, RF35 |
| Início | Responder conversas | Vai ao Chat | navegação | — |
| Início | Ver o catálogo | Vai ao catálogo | navegação | — |
| Início / Produtos | ＋ Cadastrar produto | Abre o formulário | — | RF13 |
| Formulário de produto | Categoria, Nome, Preço, Preço a combinar, Você vende por, Adicionar foto | Dados do produto | `POST /uploads` para a foto | RF13, RF16 |
| Formulário de produto | Também vendo para eventos e empresas; Tipo de oferta, Serve/Peças por lote, Pedido mínimo, Consegue fazer, Antecedência | Dados para eventos | parte do produto | RF13 |
| Formulário de produto | Publicar produto / Salvar alterações | Cria ou edita | `POST /products`, `PATCH /products/:id` | RF13, RF14 |
| Detalhe do produto | Editar produto | Abre o formulário preenchido | — | RF14 |
| Detalhe do produto | Excluir produto | Remove o produto | `DELETE /products/:id` | RF14 |
| Eventos / Início | Vou participar e levar produtos / Alterar meus produtos | Abre a escolha de produtos | — | RF40 |
| Participar do evento | Produtos (marcar), Confirmar presença com N produtos / Não vou mais participar | Grava presença e retiradas | `PUT /events/:id/participation` | RF40 |
| Chat | Conversa, Enviar | Conversa com compradoras, empresas e SEMMU | igual à compradora | RF21 |
| Perfil | Bairro, Sua história, Especialidades, WhatsApp, Salvar perfil | Grava o perfil público | `PUT /sellers/me/profile` | RF17 |
| Perfil | Sair da conta, Excluir conta | Igual à compradora | igual | RF05, RF06 |

### 2.5 Equipe SEMMU

| Tela | Botão | O que faz hoje | Operação no backend | RF |
|---|---|---|---|---|
| Barra inferior | Painel, Vendedoras, Eventos, Pedidos, Mapa | Troca de aba | navegação | — |
| Painel | (números) Empreendedoras, Produtos, Prontos para eventos, Pedidos abertos, Conversas, Feiras marcadas, Impacto estimado | Calculados no aparelho | `GET /admin/dashboard` | RF60 |
| Painel | ＋ Cadastrar vendedora | Abre o cadastro socioeconômico | — | RF34 |
| Painel | Acessar mapa da SEMMU | Vai ao Mapa | navegação | — |
| Painel | Ver pedidos e chamados | Vai a Pedidos | navegação | — |
| Painel | ＋ Criar coleção | Abre o formulário de coleção | — | RF33 |
| Nova coleção | Sugestões de nome, Nome, Início, Fim, Produtos (marcar), Criar coleção | Cria a coleção | `POST /collections` | RF33 |
| Painel | Remover (coleção) | Apaga a coleção | `DELETE /collections/:id` | RF33 |
| Painel | Ver catálogo | Vai ao catálogo | navegação | — |
| Vendedoras | Validar e preencher cadastro | Abre o cadastro ligado ao pedido | — | RF34 |
| Vendedoras | Recusar | Recusa o pedido para vender | `PATCH /seller-requests/:id` (`recusada`) | RF34 |
| Cadastro da vendedora | Código, Nome, Nascimento, Endereço, Renda, Estado civil, Dependentes, Mãe/Pai (Não informar), Acessibilidade, Validar e cadastrar / Salvar alterações | Grava o cadastro socioeconômico e promove a conta | `POST /sellers/registrations`, `PUT /sellers/registrations/:code` | RF34, RF70 |
| Vendedoras | ＋ Validar e cadastrar | Cadastro sem pedido prévio | igual | RF34 |
| Vendedoras | Consultar cadastro / Ocultar dados, Editar cadastro | Mostra dados sensíveis | `GET /sellers/registrations/:code` (com log de auditoria) | RF34, RF70 |
| Pedidos | Começar a montar | Pedido vai para "em montagem" | `PATCH /corporate-orders/:id` | RF35 |
| Pedidos | Empreendedoras que podem atender (marcar) | Sugestão com estimativa | `GET /corporate-orders/:id/candidates` | RF35 |
| Pedidos | Enviar pedido a N empreendedoras | Manda a mensagem no chat de cada uma | `POST /corporate-orders/:id/dispatch` | RF35 |
| Pedidos | Marcar como fechado / Cancelar pedido | Fecha ou cancela | `PATCH /corporate-orders/:id` | RF36 |
| Pedidos | Aprovar proposta, Recusar proposta, Iniciar execução, Concluir parceria | Andamento da parceria | `PATCH /partnerships/:id` | RF53 |
| Eventos | ＋ Cadastrar evento, Nome, Local, Data, Horário, Cadastrar evento | Cria evento com data | `POST /events` | RF42 |
| Eventos | Cancelar evento | Marca cancelado e avisa | `PATCH /events/:id` (`cancelado`) + notificação | RF43 |
| Mapa | Diminuir zoom, Aumentar zoom, Visão geral, bairros | Navega no mapa | `GET /admin/map` (contagem por bairro) | RF61 |
| Mapa | Ver mapa de São Luís | Abre o mapa de ruas | navegação | — |
| Mapa | Cadastrar evento (em um local) | Abre "Novo evento" com o local | igual a RF42 | RF42 |
| Mapa | Links de fonte (Zenodo, SEMUS, OpenStreetMap…) | Abrem sites externos | link externo | — |

---

## 3. Casos de uso

### 3.1 Diagrama

O Mermaid não tem diagrama de casos de uso próprio; o fluxograma abaixo segue a mesma convenção: atores à esquerda, casos de uso agrupados por área.

```mermaid
flowchart LR
  V([Visitante])
  CP([Compradora])
  EM([Empresa])
  EN([Empreendedora])
  SE([Equipe SEMMU])

  subgraph conta [Conta]
    UC01[UC01 Entrar / sair]
    UC02[UC02 Criar conta]
    UC03[UC03 Excluir conta]
  end
  subgraph catalogo [Catálogo]
    UC10[UC10 Buscar produtos para mim]
    UC11[UC11 Consultar ofertas para evento]
    UC12[UC12 Avaliar produto]
    UC13[UC13 Publicar / editar produto]
  end
  subgraph conversa [Conversa]
    UC20[UC20 Conversar com a empreendedora]
    UC21[UC21 Continuar no WhatsApp]
  end
  subgraph mediacao [Mediação SEMMU]
    UC30[UC30 Pedir para vender]
    UC31[UC31 Validar empreendedora]
    UC32[UC32 Fazer pedido de empresa]
    UC33[UC33 Montar e enviar pedido]
    UC34[UC34 Criar coleção da estação]
    UC35[UC35 Propor parceria]
    UC36[UC36 Analisar parceria]
  end
  subgraph feiras [Feiras]
    UC40[UC40 Cadastrar / cancelar evento]
    UC41[UC41 Confirmar presença com produtos]
    UC42[UC42 Combinar retirada na feira]
  end
  subgraph gestao [Gestão]
    UC50[UC50 Acompanhar painel e impacto]
    UC51[UC51 Consultar mapa por bairro]
  end

  V --> UC01 & UC02
  CP --> UC01 & UC03 & UC10 & UC11 & UC12 & UC20 & UC21 & UC30 & UC42
  EM --> UC01 & UC03 & UC10 & UC11 & UC12 & UC20 & UC21 & UC32 & UC35 & UC42
  EN --> UC01 & UC03 & UC13 & UC20 & UC41
  SE --> UC31 & UC33 & UC34 & UC36 & UC40 & UC50 & UC51
```

### 3.2 Descrição dos principais casos de uso

| UC | Ator | Pré-condição | Fluxo principal | Resultado |
|---|---|---|---|---|
| UC02 Criar conta | Visitante | — | Escolhe Pessoa ou Empresa → nome, CPF/CNPJ, e-mail, senha → servidor valida dígitos do documento e e-mail único | Conta `COMPRADORA` ou `EMPRESA` criada e sessão aberta |
| UC11 Consultar ofertas para evento | Compradora, Empresa | Logada | Marca "Para um evento" → data (dd/mm/aaaa) e número de pessoas → servidor devolve só produtos aptos para eventos, com quantidade e valor estimados | Lista com estimativas; nada é comprado ainda |
| UC13 Publicar produto | Empreendedora | Conta validada | Preenche o básico → opcionalmente "Também vendo para eventos e empresas" com rendimento, mínimo, capacidade e antecedência → envia foto | Produto visível no catálogo e, se marcado, nas buscas de evento |
| UC20 Conversar | Compradora, Empresa | Produto de vendedora real | "Conversar com…" cria ou reabre a conversa com mensagem pronta e editável | Mensagens ficam no servidor e aparecem nos dois lados |
| UC30 Pedir para vender | Compradora | Conta pessoa, sem pedido pendente | Nome, bairro, o que faz → envia | Pedido `pendente` na fila da SEMMU |
| UC31 Validar empreendedora | SEMMU | Pedido pendente | Abre o pedido → preenche o cadastro socioeconômico → salva | Conta vira `EMPREENDEDORA`; perfil público criado com bairro; pedido `validada` |
| UC32 Fazer pedido de empresa | Empresa | Logada | Ocasião, pessoas, data, orçamento, categorias, observações → envia | Pedido `recebido` para a SEMMU |
| UC33 Montar e enviar pedido | SEMMU | Pedido `recebido` | "Começar a montar" → servidor sugere empreendedoras com produtos aptos e estimativa → SEMMU marca as escolhidas → envia | Mensagem com o resumo no chat de cada escolhida; pedido `enviado às empreendedoras`; depois `fechado` ou `cancelado` |
| UC34 Coleção da estação | SEMMU | — | Nome (sugestões: Natal, 8 de Março, São João), início, fim, produtos | Faixa no Início de compradoras e empresas durante o período |
| UC41 Confirmar presença na feira | Empreendedora | Evento futuro com data | Escolhe os produtos que vai levar → confirma | Produtos aparecem em "Ver o que posso retirar na feira" |
| UC40 Cancelar evento | SEMMU | Evento ativo | Cancelar → confirmar | Evento `cancelado` e aviso às participantes e a quem combinou retirada |
| UC03 Excluir conta | Qualquer conta | Logada | Excluir conta → confirmar | Conta, conversas, chamados, produtos e avaliações da pessoa removidos ou anonimizados conforme a LGPD |

---

## 4. Diagrama de classes

Baseado nos tipos que já existem no app:
- `lib/localCommunity.ts`
- `lib/catalog.ts`
- `lib/marketplace.ts`
- `lib/sellerRegistration.ts`
- `components/ProductReviews.tsx`

```mermaid
classDiagram
  direction LR
  class Usuario {
    +uuid id
    +string nome
    +string email
    +Papel papel
    +bool empresa
    +string documentoFinal4
    +datetime criadoEm
    +entrar()
    +sair()
    +excluirConta()
  }
  class Papel {
    <<enumeration>>
    COMPRADORA
    EMPRESA
    EMPREENDEDORA
    SEMMU
  }
  class PerfilVendedora {
    +string bairro
    +string historia
    +string especialidades
    +string whatsapp
  }
  class CadastroSocioeconomico {
    +string codigo
    +date nascimento
    +string endereco
    +int rendaMensalCentavos
    +EstadoCivil estadoCivil
    +int dependentes
    +string nomeMae
    +string nomePai
    +string necessidadeAcessibilidade
  }
  class PedidoParaVender {
    +uuid id
    +string nome
    +string bairro
    +string oQueFaz
    +StatusPedidoVender status
  }
  class Produto {
    +uuid id
    +string nome
    +Categoria categoria
    +decimal preco
    +bool precoACombinar
    +UnidadeVenda unidade
    +bool demonstracao
    +OfertaEvento ofertaEvento
    +int serve
    +int pecasPorLote
    +int pedidoMinimo
    +int capacidade
    +int antecedenciaDias
    +estimar(pessoas) Estimativa
    +aptoParaEvento() bool
  }
  class FotoProduto {
    +uuid id
    +string url
    +string legenda
  }
  class Avaliacao {
    +int nota
    +string comentario
  }
  class Conversa {
    +uuid id
    +datetime atualizadaEm
  }
  class Mensagem {
    +uuid id
    +string texto
    +datetime enviadaEm
    +datetime lidaEm
  }
  class Evento {
    +uuid id
    +string titulo
    +string local
    +datetime inicio
    +bool cancelado
  }
  class Retirada {
    +bool confirmada
  }
  class PedidoEmpresa {
    +uuid id
    +Ocasiao ocasiao
    +int pessoas
    +date data
    +decimal orcamentoPorPessoa
    +List~Categoria~ categorias
    +string observacoes
    +StatusPedido status
    +mudarStatus(novo)
    +enviarAs(vendedoras)
  }
  class Colecao {
    +uuid id
    +string titulo
    +date inicio
    +date fim
    +ativa(hoje) bool
  }
  class Parceria {
    +uuid id
    +string proposta
    +StatusParceria status
  }
  class StatusPedido {
    <<enumeration>>
    RECEBIDO
    EM_MONTAGEM
    ENVIADO
    FECHADO
    CANCELADO
  }

  Usuario --> Papel
  Usuario "1" -- "0..1" PerfilVendedora : tem
  Usuario "1" -- "0..1" CadastroSocioeconomico : validada por SEMMU
  Usuario "1" -- "0..*" PedidoParaVender : solicita
  Usuario "1" -- "0..*" Produto : vende
  Produto "1" *-- "0..*" FotoProduto
  Produto "1" -- "0..*" Avaliacao
  Usuario "1" -- "0..*" Avaliacao : escreve
  Conversa "1" *-- "0..*" Mensagem
  Usuario "2" -- "0..*" Conversa : participa
  Evento "1" -- "0..*" Retirada
  Produto "1" -- "0..*" Retirada
  Usuario "0..*" -- "0..*" Evento : participa
  Usuario "1" -- "0..*" PedidoEmpresa : empresa faz
  PedidoEmpresa "0..*" -- "0..*" Usuario : enviado a vendedoras
  PedidoEmpresa --> StatusPedido
  Colecao "0..*" -- "1..*" Produto : reúne
  Usuario "1" -- "0..*" Parceria : empresa propõe
```

Regras de negócio que já existem no app e devem ir para o servidor, para não poderem ser burladas:
- `aptoParaEvento()` vem de `suitableForEvent` (`lib/catalog.ts`): só produto real, com tipo de oferta; lembrança vendida por lote; comida com rendimento.
- `estimar(pessoas)` vem de `eventEstimate`: arredonda pelo rendimento, respeita mínimo e múltiplo, recusa acima da capacidade e usa centavos inteiros.
- `PedidoEmpresa.mudarStatus` vem de `canMoveOrder` (`lib/marketplace.ts`): só avança, e "fechado" e "cancelado" são finais.
- `Colecao.ativa(hoje)` vem de `activeCollections`: inclui o primeiro e o último dia.
- A promoção a vendedora vem de `approveSellerRequest`: nunca vale para conta de empresa.

---

## 5. Relacionamentos (modelo de dados)

```mermaid
erDiagram
  USUARIOS ||--o| PERFIS_VENDEDORA : "tem (se empreendedora)"
  USUARIOS ||--o| CADASTROS_SOCIOECONOMICOS : "tem (se empreendedora)"
  USUARIOS ||--o{ PEDIDOS_PARA_VENDER : solicita
  USUARIOS ||--o{ PRODUTOS : vende
  PRODUTOS ||--o{ FOTOS_PRODUTO : tem
  PRODUTOS ||--o{ AVALIACOES : recebe
  USUARIOS ||--o{ AVALIACOES : escreve
  USUARIOS ||--o{ PARTICIPANTES_CONVERSA : participa
  CONVERSAS ||--|{ PARTICIPANTES_CONVERSA : tem
  CONVERSAS ||--o{ MENSAGENS : "contém"
  USUARIOS ||--o{ MENSAGENS : envia
  EVENTOS ||--o{ PARTICIPACOES_EVENTO : recebe
  USUARIOS ||--o{ PARTICIPACOES_EVENTO : confirma
  EVENTOS ||--o{ RETIRADAS : oferece
  PRODUTOS ||--o{ RETIRADAS : "disponível em"
  USUARIOS ||--o{ PEDIDOS_EMPRESA : "empresa faz"
  PEDIDOS_EMPRESA ||--o{ PEDIDO_EMPRESA_VENDEDORAS : "enviado a"
  USUARIOS ||--o{ PEDIDO_EMPRESA_VENDEDORAS : recebe
  COLECOES ||--|{ COLECAO_PRODUTOS : "reúne"
  PRODUTOS ||--o{ COLECAO_PRODUTOS : "entra em"
  USUARIOS ||--o{ PARCERIAS : "empresa propõe"
  USUARIOS ||--o{ LOG_AUDITORIA : "ação registrada"

  USUARIOS {
    uuid id PK
    text nome
    citext email UK
    text senha_hash
    text papel "COMPRADORA|EMPRESA|EMPREENDEDORA|SEMMU"
    bool empresa
    text documento_hash UK
    char4 documento_final4
    timestamptz criado_em
    timestamptz excluido_em
  }
  PERFIS_VENDEDORA {
    uuid usuario_id PK, FK
    text bairro
    varchar280 historia
    text especialidades
    text whatsapp
  }
  CADASTROS_SOCIOECONOMICOS {
    text codigo PK
    uuid usuario_id FK, UK
    date nascimento
    bytea endereco_cifrado
    int renda_mensal_centavos
    text estado_civil
    int dependentes
    bytea nome_mae_cifrado
    bytea nome_pai_cifrado
    text acessibilidade
    uuid validado_por FK
    timestamptz validado_em
  }
  PEDIDOS_PARA_VENDER {
    uuid id PK
    uuid usuario_id FK
    text nome
    text bairro
    text o_que_faz
    text status "pendente|validada|recusada"
    timestamptz criado_em
  }
  PRODUTOS {
    uuid id PK
    uuid vendedora_id FK
    text nome
    text categoria "Artesanato|Gastronomia"
    numeric preco
    bool preco_a_combinar
    text unidade
    bool demonstracao
    text oferta_evento
    int serve
    int pecas_por_lote
    int pedido_minimo
    int multiplo
    int capacidade
    int antecedencia_dias
    text composicao
    text medidas
    timestamptz criado_em
    timestamptz excluido_em
  }
  FOTOS_PRODUTO {
    uuid id PK
    uuid produto_id FK
    text url
    text legenda
    int ordem
  }
  AVALIACOES {
    uuid produto_id PK, FK
    uuid autor_id PK, FK
    smallint nota "1 a 5"
    text comentario
    timestamptz criado_em
  }
  CONVERSAS {
    uuid id PK
    uuid produto_id FK "opcional"
    uuid pedido_empresa_id FK "opcional"
    timestamptz atualizada_em
  }
  PARTICIPANTES_CONVERSA {
    uuid conversa_id PK, FK
    uuid usuario_id PK, FK
    timestamptz lida_ate
  }
  MENSAGENS {
    uuid id PK
    uuid conversa_id FK
    uuid remetente_id FK
    varchar1000 texto
    timestamptz enviada_em
  }
  EVENTOS {
    uuid id PK
    text titulo
    text local
    timestamptz inicio
    bool cancelado
    uuid criado_por FK
  }
  PARTICIPACOES_EVENTO {
    uuid evento_id PK, FK
    uuid vendedora_id PK, FK
  }
  RETIRADAS {
    uuid evento_id PK, FK
    uuid produto_id PK, FK
    bool confirmada
  }
  PEDIDOS_EMPRESA {
    uuid id PK
    uuid empresa_id FK
    text ocasiao
    int pessoas
    date data
    numeric orcamento_por_pessoa
    text categorias "lista de categorias"
    varchar500 observacoes
    text status
    timestamptz criado_em
  }
  PEDIDO_EMPRESA_VENDEDORAS {
    uuid pedido_id PK, FK
    uuid vendedora_id PK, FK
    timestamptz enviado_em
  }
  COLECOES {
    uuid id PK
    text titulo
    date inicio
    date fim
  }
  COLECAO_PRODUTOS {
    uuid colecao_id PK, FK
    uuid produto_id PK, FK
    int ordem
  }
  PARCERIAS {
    uuid id PK
    uuid empresa_id FK
    varchar700 proposta
    text status
  }
  LOG_AUDITORIA {
    bigint id PK
    uuid usuario_id FK
    text acao
    text entidade
    text entidade_id
    timestamptz em
  }
```

**Cardinalidades e regras principais:**
- **Usuário e cadastros (1:0..1):** a empreendedora tem um perfil público e um cadastro socioeconômico. Os dois existem só para `EMPREENDEDORA`.
- **Vendedora e produtos (1:N):** um produto pertence a uma vendedora. Excluir a conta faz exclusão lógica dos produtos (`excluido_em`).
- **Produto e avaliações (1:N):** uma avaliação por pessoa por produto; a chave composta impede duplicata.
- **Conversas (N:N):** cada conversa tem duas pessoas, ligadas por `PARTICIPANTES_CONVERSA`. Pode nascer de um produto ou de um pedido de empresa.
- **Eventos (N:N):** uma vendedora participa de vários eventos. Uma retirada liga evento e produto e só vale se a dona do produto participa do evento.
- **Pedido de empresa (N:N):** um pedido é enviado a várias vendedoras e uma vendedora recebe vários pedidos.
- **Coleção (N:N):** uma coleção reúne um ou mais produtos, e um produto pode estar em várias coleções.

---

## 6. Requisitos funcionais

| RF | Requisito | Perfil |
|---|---|---|
| **Conta** | | |
| RF01 | Entrar com e-mail e senha; sessão por token com renovação. | Todos |
| RF02 | Criar conta de pessoa (CPF) ou empresa (CNPJ), validando dígitos verificadores e e-mail único. | Visitante |
| RF03 | Recuperar senha por e-mail com link de uso único e validade curta. | Todos |
| RF04 | Ambiente de demonstração com contas fixas e restauração, desligado em produção. | Demonstração |
| RF05 | Sair da conta, invalidando o token de renovação. | Todos |
| RF06 | Excluir a própria conta e os dados ligados a ela. | Todos menos SEMMU |
| **Catálogo** | | |
| RF10 | Listar produtos por categoria, modo (para mim/para a empresa ou evento) e paginação. | Compradora, Empresa |
| RF11 | No modo evento, listar só produtos aptos e devolver quantidade e valor estimados para N pessoas, sem passar da capacidade. | Compradora, Empresa |
| RF12 | Mostrar o detalhe do produto com a vendedora, o bairro, a história, o selo "validada pela SEMMU", as fotos e as avaliações. | Todos |
| RF13 | Publicar produto com os dados básicos e, opcionalmente, os dados para eventos; validar como `productFromForm`. | Empreendedora |
| RF14 | Editar e excluir somente os próprios produtos. | Empreendedora |
| RF15 | Avaliar um produto com nota de 1 a 5 e comentário opcional, uma avaliação por pessoa (editável). | Compradora, Empresa |
| RF16 | Enviar fotos de produto (JPEG/PNG, até 5 MB), com redimensionamento no servidor. | Empreendedora |
| RF17 | Manter o perfil público: bairro, história (até 280 caracteres), especialidades, WhatsApp validado. | Empreendedora |
| **Conversa** | | |
| RF20 | Iniciar ou retomar uma conversa a partir de um produto, com mensagem pronta e editável. Produto de demonstração não abre conversa. | Compradora, Empresa |
| RF21 | Trocar mensagens (até 1.000 caracteres) em tempo real, com indicação de não lidas. | Todos |
| RF22 | Mostrar o botão de WhatsApp só depois do primeiro contato e só se a vendedora informou o número. | Compradora, Empresa |
| **Mediação da SEMMU** | | |
| RF30 | Pedir para vender (nome, bairro, o que faz), um pedido pendente por vez. | Compradora |
| RF31 | Fazer pedido de empresa com ocasião, pessoas, data futura, orçamento opcional, categorias e observações. | Empresa |
| RF32 | Acompanhar o andamento dos próprios pedidos de empresa. | Empresa |
| RF33 | Criar e remover coleções da estação com período e produtos; mostrar as ativas no Início. | SEMMU |
| RF34 | Validar ou recusar pedidos para vender, preenchendo o cadastro socioeconômico; ao validar, promover a conta a empreendedora. | SEMMU |
| RF35 | Montar o pedido de empresa: sugerir vendedoras com produtos aptos e estimativa, enviar o resumo ao chat das escolhidas e mostrar as respostas. | SEMMU |
| RF36 | Fechar ou cancelar pedidos de empresa, só para a frente (`canMoveOrder`). | SEMMU |
| **Feiras e eventos** | | |
| RF40 | Confirmar presença em evento futuro escolhendo os produtos que vai levar, e alterar ou desistir. | Empreendedora |
| RF41 | Listar os produtos com retirada confirmada em um evento e combinar a retirada pelo chat. | Compradora, Empresa |
| RF42 | Cadastrar evento com nome, local, data e horário (fuso de São Luís, UTC−3). | SEMMU |
| RF43 | Cancelar evento e avisar participantes e quem combinou retirada. | SEMMU |
| **Parcerias** | | |
| RF50 | Propor parceria institucional, uma proposta aberta por empresa. | Empresa |
| RF51 | Excluir a própria proposta. | Empresa |
| RF52 | Listar parceiras ativas. | Compradora, Empresa |
| RF53 | Analisar propostas: aprovar, recusar, iniciar execução, concluir. | SEMMU |
| **Gestão** | | |
| RF60 | Painel com números calculados no servidor e impacto estimado (soma dos orçamentos dos pedidos fechados, rotulada como estimativa). | SEMMU |
| RF61 | Mapa com a contagem de empreendedoras e usuárias por bairro, sem expor endereços. | SEMMU |
| RF62 | Exportar relatórios (CSV) de vendedoras, produtos e pedidos por período. | SEMMU |
| **Dados sensíveis** | | |
| RF70 | Registrar em log quem consultou, criou ou alterou cada cadastro socioeconômico. | SEMMU |

---

## 7. Requisitos não funcionais

| RNF | Categoria | Requisito |
|---|---|---|
| RNF01 | Privacidade (LGPD) | O cadastro socioeconômico (renda, dependentes, filiação, acessibilidade) é dado pessoal sensível de pessoas em situação de vulnerabilidade. Só o papel `SEMMU` lê esses dados. Endereço e nomes de mãe e pai são cifrados no banco (pgcrypto ou chave no servidor). Todo acesso fica no `LOG_AUDITORIA`. |
| RNF02 | Privacidade (LGPD) | CPF e CNPJ guardados como hash, mais os 4 últimos dígitos para exibição. Termo de uso e de consentimento no cadastro. Exclusão de conta atendida em até 15 dias. |
| RNF03 | Segurança | Senhas com Argon2id. Tokens JWT de acesso curtos (15 min) e token de renovação rotativo. HTTPS obrigatório. Limite de tentativas de login. |
| RNF04 | Segurança | Autorização checada no servidor em toda rota, por papel e por dono (ex.: só a dona edita o produto). O app nunca é a única barreira. |
| RNF05 | Segurança | Validação de toda entrada com esquemas (Zod), os mesmos limites do app (nome 80, história 280, mensagem 1.000, observações 500). Upload só de imagens, com tipo verificado. |
| RNF06 | Desempenho | Listagem do catálogo em até 500 ms (p95) para até 5.000 produtos. Imagens servidas em tamanhos reduzidos (miniatura e detalhe). |
| RNF07 | Conexão ruim | O app mantém cache das últimas consultas (TanStack Query) e mostra o que já carregou. Mensagens enviadas sem internet ficam na fila e são reenviadas. |
| RNF08 | Disponibilidade | 99% no horário comercial. Backup diário do banco com retenção de 30 dias e teste de restauração mensal. |
| RNF09 | Escala | Dimensionado para São Luís: até 10 mil contas e 500 empreendedoras no primeiro ano, em um servidor pequeno. Crescimento horizontal possível por ser uma API sem estado. |
| RNF10 | Acessibilidade | A API devolve textos completos (rótulos e mensagens de erro em português) para o app manter WCAG 2.1 AA. Nenhuma regra depende só de cor. |
| RNF11 | Manutenção | TypeScript estrito no servidor e no app. Regras de negócio em funções puras com testes (como já é em `lib/`). Cobertura mínima de 80% nessas regras. |
| RNF12 | Observabilidade | Logs estruturados (JSON) sem dados pessoais. Rastreamento de erros e métricas de uso por funcionalidade para relatórios da SEMMU. |
| RNF13 | Portabilidade | Tudo em contêineres Docker. Hospedagem em qualquer provedor ou no data center da Prefeitura. |
| RNF14 | Localização | Datas no formato dd/mm/aaaa e horário de São Luís (UTC−3). Valores em reais com centavos inteiros no banco. |

---

## 8. Tecnologias

| Camada | Tecnologia | Por quê |
|---|---|---|
| Linguagem | TypeScript | Mesma linguagem do app; as funções de `lib/` (estimativa, validações, status) podem ser reaproveitadas no servidor. |
| Servidor | Node.js 22 LTS + Fastify | Leve e rápido, com validação de esquema e documentação OpenAPI integradas. |
| Banco | PostgreSQL 16 | Relacional, adequado a pedidos, vendedoras, eventos e relatórios da SEMMU. Tem `pgcrypto` para cifrar dados sensíveis. |
| Acesso ao banco | Prisma ORM + migrações | Tipos gerados a partir do esquema e migrações versionadas. |
| Validação | Zod | Mesmos esquemas no servidor e no app. |
| Autenticação | JWT (acesso) + token de renovação, Argon2id | Funciona bem em app móvel. Os papéis ficam no token e são checados de novo em cada rota. |
| Tempo real | Socket.IO (com polling de reserva) | Chat entre compradora, empresa, empreendedora e SEMMU, mesmo em rede instável. |
| Fotos | Armazenamento compatível com S3 (MinIO no servidor próprio, ou Cloudflare R2/AWS S3) + `sharp` para redimensionar | Não guarda imagem no banco; gera miniaturas leves. |
| E-mail | SMTP (ex.: serviço da Prefeitura ou SendGrid) | Recuperação de senha e avisos de evento cancelado. |
| Documentação da API | OpenAPI/Swagger gerado pelo Fastify | O time do app consulta as rotas e os formatos. |
| Testes | Vitest + Supertest; banco de teste em Docker | Testes das regras e das rotas, com o banco real. |
| Infraestrutura | Docker Compose (API + PostgreSQL + MinIO) | Sobe o ambiente inteiro com um comando, em desenvolvimento e produção. |
| App (cliente) | Expo/React Native atual + TanStack Query | Cache, repetição automática e estado de carregamento para as chamadas à API. |
| Integração contínua | GitHub Actions | Roda tipos, testes e migrações a cada push. |

---

## 9. Migração do app e ordem de construção

### 9.1 De onde vem cada dado hoje

| Hoje (`AsyncStorage 'firmina-state'`) | Vai para |
|---|---|
| `user` | sessão (token) + `USUARIOS` |
| `community.accounts` (com `passwordVerifier` PBKDF2) | `USUARIOS`; a senha é recriada no primeiro login ou com redefinição |
| `products` (com `reviews`, `photos`) | `PRODUTOS`, `AVALIACOES`, `FOTOS_PRODUTO` |
| `events` (com `participantEmails`, `pickups`) | `EVENTOS`, `PARTICIPACOES_EVENTO`, `RETIRADAS` |
| `community.conversations` | `CONVERSAS`, `PARTICIPANTES_CONVERSA`, `MENSAGENS` |
| `community.partnerships` | `PARCERIAS` |
| `community.sellerRegistrations` | `CADASTROS_SOCIOECONOMICOS` |
| `community.profiles` | `PERFIS_VENDEDORA` |
| `community.sellerRequests` | `PEDIDOS_PARA_VENDER` |
| `community.orders` | `PEDIDOS_EMPRESA`, `PEDIDO_EMPRESA_VENDEDORAS` |
| `community.collections` | `COLECOES`, `COLECAO_PRODUTOS` |
| `seededDemoIds`, `deletedDemoEmails` | não migram (só existem no modo demonstração) |

### 9.2 Ordem sugerida

1. **Base:** Docker Compose, esquema Prisma, autenticação (RF01–RF06) e papéis.
2. **Catálogo:** produtos, fotos e avaliações (RF10–RF17). Mover `eventEstimate` e `suitableForEvent` para o servidor.
3. **Conversa:** chat em tempo real (RF20–RF22).
4. **Mediação da SEMMU:** pedidos para vender, cadastro socioeconômico com cifragem e auditoria (RF30, RF34, RF70).
5. **Empresas:** pedidos de empresa e coleções (RF31–RF33, RF35, RF36).
6. **Feiras:** eventos e retiradas (RF40–RF43).
7. **Parcerias e gestão:** parcerias, painel, mapa e relatórios (RF50–RF62).
8. **App:** trocar o `AsyncStorage` por chamadas à API, uma área de cada vez, mantendo o modo demonstração como opção de configuração.
