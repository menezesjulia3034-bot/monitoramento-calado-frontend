# Fluxos, dados e integração

## Ambientes e persistência

| Ambiente | Registros e anexos | Sessão |
| --- | --- | --- |
| Operacional | FastAPI e banco relacional. Firebase Storage para evidências. Rascunho explícito em localStorage, por perfil e vistoria. Sem registros artificiais. | Firebase Auth. O perfil ativo é consultado na API. |
| Demonstração | Fixtures JSON em `src/mocks`, usadas apenas na inicialização da base de demonstração. A base `draftline.demo.data.v1` e o IndexedDB `draftline-media` são preservados. | Sessão local persistente por navegador. A chave de sessão anterior continua legível. |

O dashboard calcula os indicadores a partir das vistorias e cadastros retornados pelo serviço. Relatórios operacionais exigem um documento com PDF. As amostras do processador e da consolidação ficam restritas ao modo demonstrativo e carregam identificação na interface e nas exportações. O fixture cobre um ponto por condição e permite exercitar os dois alertas. Os demais pontos podem ficar sem resultado.

Dados locais de versões anteriores permanecem no modo demonstrativo. A conversão de densidade histórica de t/m³ para kg/m³ ocorre na leitura do formulário e na exportação. Os cadastros antigos podem ter campos novos vazios até a edição. O snapshot do navio e do porto é salvo com uma nova assinatura local.

## Perfis

A hierarquia segue a operação existente. O responsável consulta navios e portos e executa vistorias. Administradores também podem editar os cadastros e gerenciar contas de medição. O superadministrador pode gerenciar outros administradores e atribuir ou retirar o perfil administrativo. A conta especial permanece protegida contra alterações nas telas de gestão.

## Contrato proposto para homologação

O repositório contém o adaptador cliente. Os caminhos abaixo precisam de conferência com o OpenAPI do FastAPI.

| Operação | Caminho |
| --- | --- |
| Perfil ativo e edição pessoal | `GET /me` e `PATCH /me` |
| Edição administrativa de cadastro | `PATCH /users/:id` |
| Base da área autenticada | `GET /workspace`, com `ships`, `ports`, `surveys`, `users` e `notices` |
| Solicitar acesso | `POST /access-requests`, com nome, e-mail, cargo e identificador |
| Aprovar, recusar, revogar, restaurar ou trocar perfil | `POST /users/:id/actions` |
| Cadastros | `POST /ships` e `/ports`; `PUT` e `DELETE` com `/:id` |
| Tabelas hidrostáticas | Cadastro multipart com `record` e `hydrostatics`. `GET /ships/:id/hydrostatics` retorna `downloadUrl`. |
| Vistoria e rascunho no servidor | `PUT /surveys/:id`, idempotente por ID |
| Evidências | `GET /surveys/:id/attachments`; `PUT .../:attachmentId/prepare` concede caminho no Storage; `PUT .../:attachmentId/complete` valida e associa; `DELETE .../:attachmentId` remove |
| Processamento | `GET /surveys/:id/processing`, com `estado` e `measurements[condição][ponto]` |
| Leitura manual | `PUT /surveys/:id/manual-readings/:ponto`, com `value` |
| Assinatura | `POST /surveys/:id/signature`, com `drawing` e `accepted`, após nova autenticação Firebase |

O cabeçalho Bearer contém o ID token. A API deve validar o token, o perfil e o acesso à vistoria em cada operação. As operações de edição cadastral enviam apenas nome, cargo e identificador. O e-mail permanece vinculado à autenticação e a alteração de perfil usa a operação administrativa separada. O Admin SDK cria a conta e envia o link de definição de senha após aprovação. A recuperação usa Firebase Auth. Um manipulador de link Firebase personalizado pode encaminhar `mode=resetPassword` e `oobCode` para a aplicação.

O contrato da medição segue os campos da seção 10 do cronograma. Os pontos são indexados de 0 a 5 e as condições são `arrival` e `departure`. O estado usa `enviado`, `na_fila`, `processando`, `concluido`, `inconclusivo` ou `erro`. Os subcampos de série e histograma apresentados pelos fixtures são propostas a confirmar. O cliente consulta o estado de cinco em cinco segundos enquanto ele está aberto.

O servidor deve devolver `document.pdfUrl` com acesso autorizado e `document.consolidation` com `displacement`, `cargo` e `uncertainty` em toneladas. A assinatura operacional exige verificar a reautenticação recente, recalcular o hash sobre o documento e dados arquivados, persistir data e hora, bloquear mudanças e disponibilizar o PDF atualizado de forma atômica. A assinatura demonstrativa salva uma imagem e um SHA-256 calculado localmente.

O Storage deve exigir autorização por caminho de vistoria e impedir acesso público, validar o proprietário, tipo e tamanho, e revalidar a autorização e a integridade antes de confirmar o anexo. Preparação e confirmação devem suportar nova tentativa com o mesmo ID. Uma transferência cancelada pode deixar uma reserva para expiração no servidor. O bucket, CORS e regras implantadas precisam de validação no projeto Firebase. Configuração pública do SDK pode usar Vite; contas de serviço, chaves privadas e credenciais operacionais devem ficar no servidor.

- [Firebase Auth para web](https://firebase.google.com/docs/auth/web/manage-users)
- [Firebase Storage para web](https://firebase.google.com/docs/storage/web/upload-files)
- [Instalação do SheetJS](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/)

### Responsável pela medição

A seleção registra `responsibleId`. O cargo vem de `job` no cadastro e as permissões vêm de `role`. Para permitir seleção por qualquer perfil, a API pode incluir `surveyResponsibles` em `/workspace`, com ID, nome e cargo dos profissionais disponíveis. Para concluir uma vistoria, o servidor deve validar a associação e persistir `responsibleSnapshot` com ID, nome, cargo e identificador autorizado. O PDF operacional precisa usar essa versão histórica. A identidade de quem assinou é independente e deve ser registrada no ato da assinatura.

As vistorias antigas armazenadas apenas com um rótulo de texto ficam sem responsável associado. Nenhum vínculo é inferido a partir do texto anterior ou da conta conectada. No modo local, as contas de exemplo precisam de um nome profissional cadastrado antes da seleção.
