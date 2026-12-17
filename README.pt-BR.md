<p align="center"><img src="assets/logo.svg" width="96" height="96" alt="Logo do Quiz na Lousa — lousinha verde com moldura de madeira e interrogação de giz"></p>

<h1 align="center">Quiz na Lousa</h1>

<p align="center">
  <a href="https://github.com/lucsdevgg/quiz-agent/actions/workflows/ci.yml"><img src="https://github.com/lucsdevgg/quiz-agent/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-243b32" alt="Licença MIT"></a>
  <a href="https://quiz-agent-sigma.vercel.app"><img src="https://img.shields.io/badge/demo%20ao%20vivo-quiz--agent--sigma.vercel.app-ffd95e" alt="Demo ao vivo"></a>
  <img src="https://img.shields.io/badge/idiomas-English%20%C2%B7%20Portugu%C3%AAs%20(BR)-7a5230" alt="Inglês e português do Brasil">
</p>

<p align="center"><img src="docs/screenshot.png" alt="Quiz na Lousa: painéis de lousa, manchete, formulário do quiz, faixa de placar e cartões de questões abertas" width="860"></p>

> Agente de quiz com perguntas abertas geradas e corrigidas por IA.

**Demo ao vivo:** https://quiz-agent-sigma.vercel.app — grátis, sem conta. Se a IA cair, o corretor local de matemática mantém a aula.

[Read in English](README.md)

## Novidades da v1.3

- **Inglês como padrão, Português (BR) completo**: picker de idioma em lousinha na primeira visita (English pré-selecionado, fechar mantém English), botão de idioma no topo com troca imediata e escolha salva em `quiz-agent-lang`
- **A IA segue o idioma da interface**: quiz gerado, correção e conversa voltam no idioma escolhido
- **Redesign com a mesma alma de lousa**: cabeçalho com marca + idioma, faixa de placar, responsivo do celular ao desktop, tudo dentro da área visível, sem som dentro do app
- **147 checks** na suíte, incluindo i18n (zero string em português visível no modo inglês) e smoke com IA mockada (gerar → responder → corrigir → conversar)

Agora o site **não usa opções pré-feitas**. Ele funciona como um agente:

1. O aluno/professor digita qualquer categoria ou tema.
2. A IA gera perguntas abertas.
3. O aluno responde livremente.
4. A IA corrige, aceita respostas equivalentes e explica.
5. A categoria pode ser alterada a qualquer momento.

## Arquivos

- `index.html` — interface do agente de quiz.
- `api/quiz.js` — gera quizzes dinâmicos com IA.
- `api/corrigir.js` — corrige respostas abertas com IA.
- `api/chat.js` — conversa de estudos (anexos + modo pesquisa).
- `api/ia.js` — endpoint genérico opcional.
- `vercel.json` — configuração para Vercel.
- `assets/logo.svg` — logo da lousinha.
- `docs/screenshot.png` — screenshot do README.

## IA escolhida

Padrão configurado:

```txt
qwen/qwen3-next-80b-a3b-instruct:free
```

Via OpenRouter. Também aceita ChatAnywhere, pois o backend usa protocolo compatível com OpenAI.

## Configurar a IA na Vercel

No painel da Vercel, configure variáveis de ambiente:

### OpenRouter

```txt
AI_API_KEY=sua_chave_openrouter
AI_BASE_URL=https://openrouter.ai/api/v1
AI_MODEL=qwen/qwen3-next-80b-a3b-instruct:free
```

### ChatAnywhere

```txt
AI_API_KEY=sua_chave_chatanywhere
AI_BASE_URL=https://api.chatanywhere.tech/v1
AI_MODEL=gpt-4o-mini
```

Também funcionam estes nomes alternativos:

```txt
OPENROUTER_API_KEY=...
CHATANYWHERE_API_KEY=...
```

## Segurança

Não coloque chaves dentro do `index.html`, porque tudo que está no HTML fica público no navegador.

Tokens da Vercel e chaves de IA devem ficar apenas em variáveis de ambiente ou no painel da Vercel.

## Testes

```bash
npm ci
npm test   # suíte jsdom: fluxo quiz/chat, corretor local, i18n, smoke com IA mockada, guardas anti-slop e anti-segredo
```

## Licença

MIT — veja [LICENSE](LICENSE).

## Deploy

```bash
vercel --prod
```


## A cara

Lousa de sala de aula: quadro verde, moldura de madeira, giz manuscrito (Caveat) no corpo Atkinson Hyperlegible. Zero gradiente, zero glassmorphism, zero roxo-de-IA. A auditoria visual vive na suíte (`tests/suite.cjs`, 147 checks).
