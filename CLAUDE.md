# Quiz na Lousa (quiz-agent)

Agente de estudos: o aluno digita qualquer categoria, a IA gera questões abertas, ele responde em texto livre e a IA corrige aceitando respostas equivalentes e explicando; também conversa como assistente de estudos, com anexos e modo pesquisa (fontes públicas). Se a IA cair, um corretor local de matemática mantém a aula.
Interface em arquivo único (`index.html`) + funções serverless em `api/` (quiz, corrigir, chat, ia) na Vercel; chaves só em variáveis de ambiente do servidor, nunca no cliente.
Rodar/testar: `npm ci && npm test` (suíte jsdom em `tests/suite.cjs`). Demo: https://quiz-agent-sigma.vercel.app
Identidade LOUSA: quadro verde `#243b32`, moldura de madeira `#7a5230`, giz Caveat + corpo Atkinson Hyperlegible, logo SVG (lousinha com "?") — sem emoji como logo e sem gradiente/glassmorphism (guardas na suíte e no CI). i18n da casa: inglês é o original/default (picker na primeira abertura sem escolha salva, English pré-selecionado, fechar = English; persistência `quiz-agent-lang`; botão de idioma no header em fluxo normal, nunca absoluto; troca imediata com html lang/título/aria acompanhando; pt-BR completo; zero string PT visível em EN, assertado na suíte). Prompts de IA seguem o idioma da interface (quiz/corrigir/chat/ia recebem `lang`). README lidera em inglês, com README.pt-BR espelhado.

# Regras de design
- Nada de gradiente roxo/azul genérico; use cores sólidas com contraste de verdade.
- Nada de fonte padrão sem graça; escolha uma fonte com personalidade pros títulos.
- Nada de hero centralizado com título genérico; layout assimétrico, texto à esquerda.
- Nada de emoji como ícone; use formas, linhas ou SVG simples.
- Nada de cards todos iguais em fileira; varie tamanhos e espaçamentos.
