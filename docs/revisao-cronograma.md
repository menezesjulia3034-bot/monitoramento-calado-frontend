# Revisão do cronograma do DRAFTLINE

Fonte principal [cronograma_frontend_v2(2).docx](referencias/cronograma_frontend_v2%282%29.docx), seções 1 a 12. O checkout usa esse nome para o DOCX e `Dashboard marítimo de monitoramento de calado.png` para a referência visual. Os sete wireframes foram usados para conferir os fluxos e a estrutura. A imagem visual orientou a composição e as fotografias. Os exemplos da imagem ficaram fora das fontes de dados.

A versão original tinha navegação responsiva, autenticação e gestão de contas simuladas, cadastros básicos, assistente, anexos locais e telas de resultados e relatório. O adaptador fixo gerava usuários, navios, portos e vistorias no primeiro acesso. Os relatórios vinham da situação da vistoria, mesmo sem um documento. O upload avançava por temporizador, os resultados dependiam de dados que o serviço não fornecia, e a assinatura era confirmada pelo nome digitado. A planilha usava CSV e o PDF dependia de impressão.

## Situação por etapa

| Etapa | Trabalho verificado ou implementado | Classificação e pendências |
| --- | --- | --- |
| 0 · Concepção | Cronograma, mapa de telas e sete wireframes revisados. A referência visual orienta a paleta, o painel e o uso das fotos. | Implementada parcialmente. A aprovação do orientador e o esquema naval definitivo dependem de terceiros. |
| 1 · Fundação | Vite, React, Tailwind, Router e componentes reaproveitados. Entrada, telas, estilos, utilitários, serviços e JSON organizados. Alternância por ambiente e manifesto do Firebase Hosting. | Implementada e testada localmente. Publicação e configuração Firebase dependem do projeto autorizado. Navios e portos compartilham o módulo de catálogos. |
| 2 · Acesso | Login, saída, sessão, proteção de rota e menu, solicitação, convite, ativação, recuperação, revogação e hierarquia. Firebase Auth e perfil da API no adaptador de operação. | Simulada localmente e testada. Verificação de token, estado de conta, disparo de e-mails e autenticação operacional dependem de terceiros. |
| 3 · Cadastros | Navios e portos com busca, paginação, consulta, edição e exclusão confirmada. Formulário com React Hook Form, IMO, tipo, dimensões e marcação. Upload, armazenamento e consulta da tabela hidrostática. Gestão de usuários reaproveitada. | Implementada e testada no modo demonstrativo. Validação final do domínio e dos endpoints pertence à integração. |
| 4 · Vistoria | Quatro etapas, seis calados por condição, densidade em kg/m³, quantidades em toneladas, tanques de lastro/combustível, revisão em tabela, rascunho e XLSX. | Implementada e testada localmente. Validação de faixas é provisória. Rascunho compartilhado entre dispositivos depende do servidor. |
| 5 · Evidências | Seleção de arquivos, câmera nativa e formulário de captura interna, duração a partir dos metadados quando disponíveis, tamanho, formato, ponto e Beaufort, checklist, fotos, player e resumo. Storage resumable com progresso, cancelamento e reenvio. | Validação local, player e prévia de fotografia testados em Chrome. Câmera nativa em Android, upload operacional, limites oficiais, regras implantadas e disparo do processamento dependem de hardware ou integração. |
| 6 · Resultados | Consulta periódica, seis estados, metadados do contrato, série, histograma, faixa ±U, alertas e leitura manual. | Simulada localmente e testada. Um ponto por condição tem fixture. Resultado de vídeo real, conteúdo da série e detalhes do contrato exigem o módulo de vídeo. |
| 7 · Relatório | Consolidação, prévia/download PDF, XLSX, documentos reais condicionados à presença de PDF, busca e data, assinatura desenhada com aceite e reautenticação, hash local e bloqueio após assinatura. | Simulada localmente e testada. Consolidação, PDF, assinatura e arquivamento operacionais exigem o FastAPI. |
| 8 · Entrega | Build e roteiro no Chrome, revisão de navegação e responsividade, gráficos por rota carregados sob demanda, README, guia e contrato documentados. | Implementada parcialmente. Tablet Android real, homologação, revisão das regras implantadas e publicação ainda pendentes. |

Os intervalos originais das etapas são semanas 1–2, 3–4, 5–6, 7–9, 10–13, 14–16, 17–19, 20–22 e 23–25. As semanas 26–27 são reserva. O cronograma exige integração à branch principal, roteiro sem falha, verificação em computador e celular, estados de carregamento/vazio/erro, documentação e demonstração ao orientador para concluir uma etapa.

## Origens e separação dos dados

| Origem | Revisão |
| --- | --- |
| `src/services/demo.js` | Continha o seed em código e o injetava ao importar. A base passou a inicializar sob demanda, apenas no serviço demonstrativo. |
| `src/mocks/*.json` | Guarda cadastros, vistorias e resultado/consolidação fictícios. A interface identifica o ambiente. O build operacional foi verificado quanto à ausência da senha e dos registros de exemplo pesquisados. |
| localStorage | A base demonstrativa v1 foi preservada inclusive quando já contém registros cadastrados. O modo operacional usa chaves próprias para rascunhos, sem migrar a base demonstrativa. |
| sessionStorage | Guardava o ID da conta local. O modo demonstrativo ainda aceita a chave antiga e persiste sessões novas no localStorage. |
| IndexedDB | Mantém arquivos de demonstração e o anexo hidrostático local. A aplicação operacional acessa anexos pelo adaptador de API e Firebase Storage. |
| Banco e API | O repositório é o front-end. O acesso aos registros operacionais está no adaptador FastAPI, cujo contrato ainda requer homologação. |

## Marcos

- **M1.** Wireframes e campos revisados. Aprovação do orientador pendente.
- **M2.** Login e cadastros demonstrados localmente. Publicação e validação operacional pendentes.
- **M3.** Vistoria e associação local verificadas com vídeo de teste. Transferência para o bucket e associação no servidor pendentes.
- **M4.** Indicadores e alertas verificados em fixtures. Falta uma saída do módulo de vídeo real.
- **M5.** PDF e assinatura percorridos na demonstração. Falta arquivamento operacional.
- **M6.** Build e verificações locais executados. Faltam tablet Android real, homologação e publicação.

Itens desejáveis adiados incluem filtros avançados, revisão de consistência, pausa/retomada visível, miniaturas, autocorrelação, comparação, reprocessamento, histórico, compartilhamento e teste de usabilidade. O backlog futuro mantém PWA, app Android, vídeo ao vivo, galeria anotada, ICP-Brasil, painel gerencial por porto, integração portuária e idiomas adicionais.

## Roteiro de verificação

| Fluxo | Verificação |
| --- | --- |
| Acesso | Acessar build padrão sem Firebase, confirmar aviso e ausência de seed. Iniciar demonstração em outra origem. Rejeitar senha errada e credencial de conta pendente, entrar, verificar menu e URL protegida, recuperar senha e testar hierarquia. |
| Cadastros | Entrar como administrador, testar campos obrigatórios, cadastrar navio com arquivo, consultar e baixar o arquivo, editar, confirmar exclusão. Repetir com porto e verificar proteção de cadastros vinculados. |
| Vistoria | Preencher dados gerais, salvar e recarregar. Informar calados, densidade e tanque. Retomar e concluir as duas condições. Conferir tabelas da revisão e o arquivo XLSX. |
| Evidências | Um MP4 de 3 s deve ser recusado. Um de 31 s deve aparecer com ponto e Beaufort, exigir o checklist e abrir no player. Conferir indicação de validação local. |
| Resultado | Conferir resultado simulado, aviso de N_ef, menos de 50% de frames, registro manual e estados vazios. |
| Relatório | Filtrar por data, abrir PDF, baixar arquivo, desenhar, aceitar, testar senha incorreta e correta. Reabrir leitura e confirmar o bloqueio. |
| Layout | Conferir larguras de 360, 800, 1024 e 1440 px, menu recolhido e fechamento com Escape. |

`npm test` cobre regras e serviços com armazenamento isolado. A passagem no Chrome foi executada com dados fictícios e vídeos gerados para o roteiro. Os seis testes automatizados passaram. O build operacional passou e a busca no pacote compilado não encontrou os identificadores, e-mails e a senha de demonstração pesquisados. O Excel foi reconhecido pelo SheetJS com as abas Vistoria, Chegada e Saída e o relatório baixado foi reconhecido como PDF. O axe-core encontrou baixo contraste no identificador das tabelas de vistorias e relatórios. Depois da correção, a verificação automatizada WCAG A/AA não apresentou violações nas nove telas autenticadas avaliadas. O formato nativo de câmera, upload remoto, cancelamento remoto e reenvio remoto exigem homologação específica.

No início da revisão, a árvore do Git estava limpa. A consulta ao GitHub confirmou `origin/main` em `ed7cb54`. As alterações estão no checkout local, sem commit, push ou publicação.
