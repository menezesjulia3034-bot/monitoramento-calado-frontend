# DRAFTLINE

**Vessel Draft Monitoring** · Precision in every measurement.

Aplicação React e Vite para o fluxo de vistoria de calado. A mesma aplicação atende desktop, tablet e smartphone. A versão deste repositório inicia em **modo demonstrativo**, com dados e anexos locais ao navegador.

## Executar

Requer Node.js 22.12+ na série 22, ou uma versão compatível mais recente.

```sh
npm ci
npm run dev
```

Abra o endereço mostrado pelo Vite, normalmente `http://localhost:5173`. Para verificar uma versão compilada, use `npm run build` e depois `npm run preview`. Para testar a câmera interna e a definição de senha em um dispositivo físico, sirva a aplicação em uma origem HTTPS confiável. A opção nativa de captura usa os recursos disponibilizados pelo seletor de arquivos do dispositivo.

## Contas de demonstração

Todas as contas iniciais usam a senha `Draftline2026`.

| Perfil | Conta |
|---|---|
| Superadministrador | `super@draftline.demo` |
| Administrador | `admin@draftline.demo` |
| Responsável pela medição | `medicao@draftline.demo` |

Uma solicitação aprovada oferece um **Convite local** na tabela de usuários. Abra o convite para definir a senha. A recuperação também fornece um link local quando o e-mail corresponde a uma conta ativa. Os dados deste ambiente ficam no navegador usado na demonstração. Use dados fictícios.

## Roteiro da apresentação

1. Entre como superadministrador. Demonstre a solicitação, aprovação, convite local e atribuição de perfil em Usuários.
2. Em Vistorias, crie um rascunho, percorra chegada e saída e confira a revisão. Para anexar, abra **Gerenciar vídeos** na condição correspondente. Use um arquivo de 30 a 60 segundos e selecione o ponto e o Beaufort. Fotos podem ser anexadas na mesma tela.
3. Abra a vistoria demonstrativa **DL-2026-104** para acessar a tela de resultado e salvar uma leitura manual. A medição automática fica indisponível sem dados do processador. Abra o relatório para exportar leituras em CSV, imprimir ou testar a confirmação de assinatura local.
4. Para testar o acesso de medição, encerre a sessão e entre com a conta correspondente. O perfil consulta cadastros e trabalha nas vistorias.

## Verificação

Use `npm test` para executar as verificações locais de dados e permissões. A interface também foi exercitada no Chromium de 320 a 1440 px, incluindo menus, saída e chegada, vídeos e fotos, gráficos com dados isolados de teste e relatório. Os fluxos passaram no WebKit com perfis emulados de iPhone e iPad. A gravação interna foi verificada com câmera virtual no Chromium. A captura nativa e a reprodução de formatos específicos devem ser validadas nos aparelhos que serão usados.

## Integração e decisões pendentes

- A interface consome o adaptador selecionado em `src/services/index.js`. A implementação local de sessão, administração, cadastros e vistorias está em `src/services/demo.js`. Anexos locais ficam em IndexedDB através de `src/services/media.js`. Esses módulos são os pontos de substituição pelos adaptadores de autenticação, armazenamento e API quando existirem contratos publicados. Permissões, emissão de convites, validação dos arquivos e regras de transição também precisam de aplicação no servidor.
- `src/services/measurements.js` disponibiliza a leitura por vistoria, condição e índice do ponto. A interface espera média, incerteza, metadados, série temporal com intervalo de incerteza por amostra e histograma. A integração deve mapear o retorno validado do módulo de processamento para esse formato. O modo local não gera resultados, não executa análise de imagem e não avança uma vistoria recém-encaminhada a **Aguardando assinatura**.
- A assinatura é uma confirmação local para demonstração. Modelo definitivo do relatório, signatários, controle de versões e mecanismo de assinatura de produção aguardam confirmação.
- As referências disponíveis têm sete wireframes em PNG, uma referência visual de dashboard em PNG e o cronograma DOCX. A referência visual orienta a composição e não alimenta os registros. O documento separado de campos e o arquivo Canva não estavam no checkout. A interface usa os wireframes e os campos explicitados no pedido. O campo ID na listagem, o acesso ao formulário público a partir do login, os anexos de foto e os estados adicionais de usuários seguem as orientações posteriores.
- Nome, IMO e bandeira para Navios, e nome, código e localização para Portos são a estrutura inicial. A soma das quantidades em toneladas para o total declarado é provisória. Os formatos de mídia, o limite local de 150 MB por vídeo e de 20 MB por foto, a obrigatoriedade de campos e a cobertura de pontos devem ser confirmados para produção. A reprodução depende dos codecs do navegador.
- A exportação de leituras está disponível em CSV. O relatório em PDF usa a impressão do navegador. O envio de e-mail, o armazenamento remoto e a integração com Firebase/FastAPI dependem da configuração dos serviços.


## Dashboard, relatórios e origem dos dados

Após o login, **Início** apresenta o painel operacional. Os indicadores contam as vistorias assinadas, os rascunhos e vistorias aguardando assinatura, as vistorias em processamento e os navios cadastrados. O panorama conta os registros pela data da vistoria. A atividade recente exibe os eventos locais do usuário autenticado. Em **Relatórios**, é possível buscar por ID, navio ou porto e filtrar pela situação da assinatura.

A aplicação usa exclusivamente o adaptador demonstrativo neste checkout. Os registros iniciais vêm de `startingData()` e são criados apenas quando o navegador ainda não tem a base local. Os registros criados e alterados durante o uso ficam na mesma base demonstrativa e os anexos ficam em IndexedDB. A evolução visual mantém as chaves e os dados existentes. Nenhum dado operacional real é consultado nesta versão.

## Créditos das fotografias

- **Port Jersey container ship sunset 2018**, Eric Kilby. [Original no Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Port_Jersey_container_ship_sunset_2018.jpg) · [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/).
- **RCT Sunset**, VileGecko. [Original no Wikimedia Commons](https://commons.wikimedia.org/wiki/File:RCT_Sunset.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

As versões em WebP foram redimensionadas. A interface aplica enquadramento e sobreposições em CSS. As imagens distribuídas mantêm as licenças indicadas.
