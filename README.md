# DRAFTLINE

**Vessel Draft Monitoring**

Aplicação web para cadastro de embarcações e portos, vistoria de calado, coleta de evidências, revisão da medição e emissão do relatório. A base usa React, Tailwind, React Hook Form, JavaScript, Vite, React Router, Recharts e SheetJS.

## Instalação

Requer Node.js 22.12 ou superior e npm. Na raiz do repositório, execute:

```sh
npm ci
npm run dev
```

O Vite informa o endereço local, normalmente `http://127.0.0.1:5173`. O modo operacional é o padrão. Configure as variáveis de `.env.example` em `.env.local` para autenticação e acesso à API. Sem Firebase Auth e FastAPI configurados, a tela de acesso explica a dependência.

Para executar a demonstração em Linux ou macOS:

```sh
VITE_DATA_MODE=demo npm run dev -- --port 5174
```

Também é possível definir `VITE_DATA_MODE=demo` em `.env.local` e reiniciar o Vite. No Windows PowerShell, configure `$env:VITE_DATA_MODE = 'demo'` antes de iniciar o servidor. Use uma origem separada para a demonstração, por exemplo a porta 5174.

| Conta de demonstração | Perfil |
| --- | --- |
| `super@draftline.demo` | Superadministrador |
| `admin@draftline.demo` | Administrador |
| `medicao@draftline.demo` | Responsável pela medição |

A senha inicial das três contas fictícias é `Draftline2026`. Se a senha já tiver sido alterada, use **Esqueci minha senha** para abrir o link local de recuperação. Use dados fictícios nesse ambiente.

## Verificação e publicação

```sh
npm test
npm run build
npm run preview
```

O Firebase Hosting usa `dist/` e a configuração em `firebase.json`. A publicação requer projeto Firebase autorizado, uma API de homologação, as variáveis operacionais configuradas no build e validação das regras de Storage e Auth. Para a câmera interna em dispositivo físico, sirva a aplicação por HTTPS confiável. O seletor nativo usa os recursos disponíveis no navegador e no aparelho.

- [Guia do usuário](docs/guia-usuario.md)
- [Fluxos e integração](docs/fluxos.md)
- [Revisão do cronograma e verificação](docs/revisao-cronograma.md)

## Créditos das fotografias

- Eric Kilby. [Port Jersey container ship sunset 2018](https://commons.wikimedia.org/wiki/File:Port_Jersey_container_ship_sunset_2018.jpg) · [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/).
- VileGecko. [RCT Sunset](https://commons.wikimedia.org/wiki/File:RCT_Sunset.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

As versões WebP foram redimensionadas. O enquadramento e as sobreposições ficam no CSS.
