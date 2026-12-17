<p align="center"><img src="assets/logo.svg" width="96" height="96" alt="Quiz on the Chalkboard logo — a green chalkboard with a wooden frame and a chalk question mark"></p>

<h1 align="center">Quiz on the Chalkboard</h1>

<p align="center">
  <a href="https://github.com/lucsdevgg/quiz-agent/actions/workflows/ci.yml"><img src="https://github.com/lucsdevgg/quiz-agent/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-243b32" alt="MIT license"></a>
  <a href="https://quiz-agent-sigma.vercel.app"><img src="https://img.shields.io/badge/live%20demo-quiz--agent--sigma.vercel.app-ffd95e" alt="Live demo"></a>
  <img src="https://img.shields.io/badge/languages-English%20%C2%B7%20Portugu%C3%AAs%20(BR)-7a5230" alt="English and Brazilian Portuguese">
</p>

<p align="center"><img src="docs/screenshot.png" alt="Quiz on the Chalkboard: chalkboard panels, the AI asks headline, quiz form, score strip and open-ended question cards" width="860"></p>

> AI quiz agent with no preset options — it works like a real agent:

1. The student or teacher types any category or topic
2. The AI generates open-ended questions
3. The student answers in free text
4. The AI grades, accepts equivalent answers and explains
5. The category can be changed at any time

**Live demo:** https://quiz-agent-sigma.vercel.app — free, no account. If the AI is down, the built-in local math grader keeps the class going.

[Leia em Português](README.pt-BR.md)

## What's new in v1.3

- **English by default, Português (BR) complete**: a chalkboard language picker on first visit (English pre-selected, closing keeps English), a language button in the header with instant switching, and the choice saved in `quiz-agent-lang`
- **The AI follows the interface language**: generated quizzes, grading and chat answers come back in the language you picked
- **Redesign, same chalkboard soul**: header with brand + language, score strip, responsive from phone to desktop, everything inside the visible area, no sound inside the app
- **147 checks** in the suite, including i18n (zero Portuguese strings visible in English mode) and a mocked-AI smoke test (generate → answer → grade → chat)

## What's new in v1.2

- **Category persists** (localStorage) — the old hardcoded default is gone; empty field on first visit
- **🌐 Research mode**: check it before generating a quiz, or press 🌐 in the chat to research the web (OpenAlex + Wikipedia, free public sources) before that answer
- **📎 Attachments**: attach txt/md/csv/json/log/xml/html or **pdf** (pdf.js extracts the text). Content goes to the AI as an explained `<arquivo>` block — you can ⬇ download it back as .txt, and **Send only enables with text or attachment**
- **Robust free AI**: Gemma 4 31B → Nemotron 3 Super → Qwen 3.8 → Gemma 4 26B → Pollinations (last resort, keyless)
- **No more 10s timeouts** (`maxDuration: 30`)

## The look (no AI-slop)

Chalkboard classroom: green board, wooden frame, handwritten chalk (Caveat) on Atkinson Hyperlegible body. Zero gradients, zero glassmorphism, zero purple. The audit lives in `tests/suite.cjs` (147 checks) — visual tells are regression-tested.

## Files

- `index.html` — quiz agent UI
- `api/quiz.js` — generates dynamic quizzes with AI
- `api/corrigir.js` — grades open answers with AI
- `api/chat.js` — study chat (attachments + research mode)
- `api/ia.js` — optional generic endpoint
- `vercel.json` — Vercel configuration
- `assets/logo.svg` — chalkboard logo
- `docs/screenshot.png` — README screenshot

## Chosen AI

Default configuration:

```txt
qwen/qwen3-next-80b-a3b-instruct:free
```

Via OpenRouter. ChatAnywhere also works, since the backend uses the OpenAI-compatible protocol.

## Configure the AI on Vercel

In the Vercel dashboard, set environment variables:

### OpenRouter

```txt
AI_API_KEY=your_openrouter_key
AI_BASE_URL=https://openrouter.ai/api/v1
AI_MODEL=qwen/qwen3-next-80b-a3b-instruct:free
```

### ChatAnywhere

```txt
AI_API_KEY=your_chatanywhere_key
AI_BASE_URL=https://api.chatanywhere.tech/v1
AI_MODEL=gpt-4o-mini
```

These alternative names also work:

```txt
OPENROUTER_API_KEY=...
CHATANYWHERE_API_KEY=...
```

## Security

Never put keys inside `index.html` — everything in the HTML is public in the browser.

Vercel tokens and AI keys must live only in environment variables or the Vercel dashboard.

## Testing

```bash
npm ci
npm test   # jsdom suite: quiz/chat flow, local math grader, i18n, mocked-AI smoke, anti-slop and anti-secret guards
```

## License

MIT — see [LICENSE](LICENSE).

## Deploy

```bash
vercel --prod
```
