// ============================================================
// 🧑‍🏫 Suíte de consistência — Quiz na Lousa (quiz-agent)
// Joga de verdade com o corretor local de matemática (sem IA),
// testa memória/chat/escape e BLINDA a identidade anti-vibe.
// ============================================================
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n;\n');
const htmlSemScript = html.replace(/<script>[\s\S]*?<\/script>/g, '');

let pass = 0, fail = 0;
function ok(cond, nome) {
  if (cond) { pass++; console.log('  ✓ ' + nome); }
  else { fail++; console.log('  ✗ FALHOU: ' + nome); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

function carregar(seeds) {
  const dom = new JSDOM(htmlSemScript, { url: 'http://localhost/', runScripts: 'outside-only' });
  // suíte histórica roda em pt-BR (idioma salvo); seeds['quiz-agent-lang']=null simula 1ª visita
  const todos = { 'quiz-agent-lang': 'pt-BR', ...(seeds || {}) };
  for (const [k, v] of Object.entries(todos)) { if (v !== null) dom.window.localStorage.setItem(k, v); }
  dom.window.eval(scripts + `
    ;globalThis.__Q = { get chatMessages(){ return chatMessages; }, set chatMessages(v){ chatMessages = v; }, renderMessages };`);
  return dom;
}

(async () => {
  console.log('— ESTRUTURA DA LOUSA —');
  {
    const dom = carregar();
    const d = dom.window.document;
    ok(d.getElementById('agentForm') !== null, 'formulário do agente existe');
    ok(['categoria', 'quantidade', 'nivel', 'instrucoes'].every(id => d.getElementById(id)), 'controles: categoria, quantidade, nível, instruções');
    ok(d.getElementById('tabQuiz') && d.getElementById('tabChat'), 'duas abas (quiz / conversa)');
    d.getElementById('tabChat').click();
    ok(d.getElementById('chatView').classList.contains('active'), 'aba Conversa abre');
    ok(!d.getElementById('quizView').classList.contains('active'), 'aba Quiz fecha');
    d.getElementById('tabQuiz').click();
    ok(d.getElementById('quizView').classList.contains('active'), 'volta pra aba Quiz');
    ok(d.getElementById('messages').textContent.includes('professora de plantão'), 'saudação da professora');
  }

  console.log('— DEMO LOCAL (sem IA) —');
  {
    const dom = carregar();
    const w = dom.window, d = w.document;
    d.getElementById('mathDemo').click();
    ok(d.querySelectorAll('#quiz .card').length === 6, 'demo carrega 6 questões');
    ok(d.getElementById('totalCount').textContent === '6', 'placar conta 6 questões');
    ok(d.getElementById('checkAll').disabled === false, 'botões de correção habilitam');
  }

  console.log('— CORRETOR LOCAL (a IA caiu, a aula continua) —');
  {
    const dom = carregar();
    const w = dom.window, d = w.document;
    d.getElementById('mathDemo').click();
    // responde 3x + 5x = 8x
    d.getElementById('ans-q4').value = '8x';
    w.checkOne('q4');
    await sleep(80);
    ok(d.getElementById('fb-q4').classList.contains('ok'), 'resposta certa vira verde');
    ok(d.getElementById('fb-q4').textContent.includes('Correto'), 'feedback de acerto');
    ok(d.getElementById('okCount').textContent === '1', 'placar conta o acerto');
    ok(d.getElementById('percentCount').textContent === '17%', 'aproveitamento 1/6 = 17%');
    // resposta errada
    d.getElementById('ans-q2').value = 'composto';
    w.checkOne('q2');
    await sleep(80);
    ok(d.getElementById('fb-q2').classList.contains('bad'), '17 é primo — "composto" vira vermelho');
    ok(d.getElementById('answeredCount').textContent === '2', 'respondidas conta 2');
    ok(d.getElementById('percentCount').textContent === '17%', 'aproveitamento = acertos/questões (1/6 = 17%, errar não pune o placar');
    // dica
    w.showHint('q3');
    ok(d.getElementById('ex-q3').classList.contains('show') && d.getElementById('ex-q3').textContent.includes('primos'), 'dica abre com texto');
    // limpar
    d.getElementById('reset').click();
    ok(d.getElementById('ans-q4').value === '' && d.getElementById('fb-q4').textContent.includes('Aguardando'), 'limpar respostas zera tudo');
    ok(d.getElementById('okCount').textContent === '0', 'placar volta a zero');
  }

  console.log('— PERSISTÊNCIA DO QUIZ (F5 não apaga) —');
  {
    const dom = carregar();
    const w = dom.window, d = w.document;
    d.getElementById('mathDemo').click();
    d.getElementById('ans-q4').value = '8x';
    d.getElementById('ans-q4').dispatchEvent(new w.Event('input', { bubbles: true }));
    ok(!!w.localStorage.getItem('lousaQuizV1'), 'quiz salvo ao digitar a resposta');
    w.checkOne('q4'); await sleep(120);
    d.getElementById('ans-q2').value = 'composto';
    w.checkOne('q2'); await sleep(120);
    const salvo = w.localStorage.getItem('lousaQuizV1');
    const hist = w.localStorage.getItem('lousaHistoricoV1');
    ok(hist && JSON.parse(hist)[0].erros.length === 1, 'histórico registra 1 erro pra revisão');
    const dom2 = carregar({ lousaQuizV1: salvo, lousaHistoricoV1: hist });
    const d2 = dom2.window.document;
    ok(d2.querySelectorAll('#quiz .card').length === 6, 'F5: questões restauradas');
    ok(d2.getElementById('ans-q4').value === '8x', 'F5: resposta digitada restaurada');
    ok(d2.getElementById('okCount').textContent === '1' && d2.getElementById('answeredCount').textContent === '2', 'F5: placar restaurado');
    ok(d2.getElementById('fb-q2').classList.contains('bad'), 'F5: feedback do erro restaurado');
    ok(!d2.getElementById('historicoBox').hidden && d2.getElementById('historicoLista').textContent.includes('primo'), 'histórico visível com revisão do erro');
    d2.getElementById('reset').click();
    const dom3 = carregar({ lousaQuizV1: dom2.window.localStorage.getItem('lousaQuizV1') });
    ok(dom3.window.document.getElementById('ans-q4').value === '' && dom3.window.document.getElementById('okCount').textContent === '0', 'limpar respostas também persiste');
    const dom4 = carregar({ lousaQuizV1: '{"v":99,"questions":"lixo"}' });
    ok(dom4.window.document.querySelectorAll('#quiz .card').length === 0, 'estado salvo inválido não quebra nem inventa quiz');
  }

  console.log('— CORRETOR LOCAL: CASOS DE MATEMÁTICA —');
  {
    const dom = carregar();
    const w = dom.window;
    const q = (enunciado, esperada) => ({ enunciado, respostaEsperada: esperada });
    ok(w.norm('8X²') === '8x^2', 'norm: maiúscula, ² e espaços normalizam');
    ok(w.localMathCheck(q('Quais são os divisores positivos de 18?', ''), '1, 2, 3, 6, 9, 18').correta, 'divisores de 18: aceita na ordem');
    ok(!w.localMathCheck(q('Quais são os divisores positivos de 18?', ''), '1, 2, 3, 6, 18').correta, 'divisores de 18: rejeita incompleto');
    ok(w.localMathCheck(q('17 é primo ou composto?', ''), 'primo').correta, '17 é primo: aceita');
    ok(w.localMathCheck(q('Fatore 36 em fatores primos.', ''), '2·2·3·3').correta, 'fatoração de 36 aceita notação com ·');
    ok(w.localMathCheck(q('Resolva: 4x × 2x = ?', ''), '8x²').correta, '4x×2x aceita 8x²');
    ok(w.localMathCheck(q('Coloque em fator comum: 15x + 10.', ''), '5(3x + 2)').correta, 'FCE 15x+10 aceita 5(3x+2)');
    ok(w.escapeHtml('<b>&"') === '&lt;b&gt;&amp;&quot;', 'escapeHtml neutraliza HTML (anti-injection)');
  }

  console.log('— MEMÓRIA E CONVERSA (localStorage) —');
  {
    const dom = carregar();
    const w = dom.window, d = w.document;
    d.getElementById('userName').value = 'Luke';
    d.getElementById('memory').value = 'gosto de exemplos curtos';
    d.getElementById('saveMemory').click();
    ok(w.localStorage.getItem('aiUserName') === 'Luke', 'nome persiste');
    ok(w.localStorage.getItem('aiMemory') === 'gosto de exemplos curtos', 'memória persiste');
    // mesma janela: esvazia os campos e repõe do storage (o que loadMemory faz ao abrir)
    d.getElementById('userName').value = '';
    d.getElementById('memory').value = '';
    w.loadMemory();
    ok(d.getElementById('userName').value === 'Luke', 'loadMemory repõe nome/memória do storage');
    // chat offline: fetch não existe → erro amigável, aula continua
    d.getElementById('chatInput').value = 'me explica fatoração';
    d.getElementById('chatForm').dispatchEvent(new w.Event('submit', { cancelable: true }));
    await sleep(120);
    let msgs = d.querySelectorAll('.msg');
    ok(msgs.length === 2 && msgs[1].textContent.includes('Desculpa'), 'offline: erro amigável da professora');
    ok(msgs[0].classList.contains('user') && msgs[1].classList.contains('ai'), 'bolhas user/ai nos lados certos');
    ok((w.localStorage.getItem('chatMessages') || '').includes('me explica fatoração'), 'offline: pergunta e erro persistem na hora (F5 não perde)');
    // chat com IA respondendo (fetch mockado): persiste de verdade
    w.fetch = async () => ({ ok: true, json: async () => ({ texto: 'Fatoração é escrever um número como multiplicação de primos.' }) });
    d.getElementById('chatInput').value = 'agora com a IA';
    d.getElementById('chatForm').dispatchEvent(new w.Event('submit', { cancelable: true }));
    await sleep(120);
    msgs = d.querySelectorAll('.msg');
    ok(msgs.length === 4, 'IA respondeu (4 mensagens na lousa)');
    const salvo = JSON.parse(w.localStorage.getItem('chatMessages'));
    ok(Array.isArray(salvo) && salvo.length === 4 && salvo[3].content.includes('Fatoração'), 'conversa persiste no navegador');
    d.getElementById('clearChat').click();
    ok(w.localStorage.getItem('chatMessages') === null && d.querySelectorAll('.msg').length === 1, 'limpar conversa restaura a saudação');
  }

  console.log('— 📌 CATEGORIA PERSISTENTE (bug do "sempre aparece") —');
  {
    ok(!/id="categoria"[^>]*value="matemática: divisores/.test(html), 'input de categoria NÃO tem value hardcodado');
    const dom = carregar({ aiLastCategoria: 'história do Brasil' });
    ok(dom.window.document.getElementById('categoria').value === 'história do Brasil', 'recarregar repõe a última categoria real (localStorage)');
    const domVazio = carregar();
    ok(domVazio.window.document.getElementById('categoria').value === '', 'primeira visita: campo vazio com placeholder');
  }

  console.log('— 🌐 PESQUISAR ANTES DE GERAR —');
  {
    const dom = carregar();
    const w = dom.window, d = w.document;
    let capturado = null;
    w.fetch = async (url, opt) => { capturado = JSON.parse(opt.body); return { ok: true, json: async () => ({ fonte: 'ia', modelo: 'teste/x', questoes: [{ id: 'q1', categoria: 't', enunciado: '2+2?', respostaEsperada: '4', dica: 'd' }] }) }; };
    d.getElementById('categoria').value = 'tabuada do 7';
    d.getElementById('pesquisarQuiz').checked = true;
    d.getElementById('agentForm').dispatchEvent(new w.Event('submit', { cancelable: true }));
    await sleep(60);
    ok(capturado && capturado.categoria === 'tabuada do 7', 'gerar envia a categoria digitada');
    ok(capturado && capturado.pesquisar === true, 'checkbox 🌐 vai no payload');
    ok(capturado && capturado.lang === 'pt-BR', 'gerar envia lang=pt-BR (prompt segue a interface)');
    ok(w.localStorage.getItem('aiLastCategoria') === 'tabuada do 7', 'categoria salva pra próxima visita');
    ok(d.querySelectorAll('#quiz .card').length === 1, 'quiz renderizou');
  }

  console.log('— 📎 ANEXOS + REGRA DO ENVIAR —');
  {
    const dom = carregar();
    const w = dom.window, d = w.document;
    ok(d.getElementById('sendChat').disabled === true, 'Enviar nasce desabilitado (sem texto, sem anexo)');
    d.getElementById('chatInput').value = 'oi';
    w.updateSend();
    ok(d.getElementById('sendChat').disabled === false, 'com texto, Enviar habilita');
    d.getElementById('chatInput').value = '';
    w.updateSend();
    ok(d.getElementById('sendChat').disabled === true, 'sem texto de novo, desabilita');
    // anexar txt (FileReader real do jsdom)
    const f = new w.File(['linha 1\nlinha 2 com conteúdo'], 'resumo.txt', { type: 'text/plain' });
    await w.processarFiles([f]);
    await sleep(80);
    ok(d.querySelectorAll('#anexosBox .anexo-chip').length === 1, 'anexo vira chip no composer');
    ok(d.getElementById('sendChat').disabled === false, 'com anexo (sem texto), Enviar habilita');
    ok(d.getElementById('anexosBox').textContent.includes('resumo.txt'), 'chip mostra o nome do arquivo');
    // enviar com anexo: payload leva conteudo + mensagem placeholder
    let capturado = null;
    w.fetch = async (url, opt) => { capturado = JSON.parse(opt.body); return { ok: true, json: async () => ({ texto: 'Li o arquivo!' }) }; };
    d.getElementById('chatForm').dispatchEvent(new w.Event('submit', { cancelable: true }));
    await sleep(80);
    ok(capturado && Array.isArray(capturado.anexos) && capturado.anexos[0].conteudo.includes('linha 1'), 'anexo vai no payload com o conteúdo extraído');
    ok(capturado && capturado.mensagens[capturado.mensagens.length - 1].content.includes('[arquivo anexado'), 'mensagem do user cita o anexo');
    ok(d.querySelectorAll('#anexosBox .anexo-chip').length === 0, 'após enviar, chips limpos');
    ok(d.getElementById('sendChat').disabled === true, 'e o Enviar volta a desabilitar');
    // submit sem nada: não envia nada
    let nada = null;
    w.fetch = async (url, opt) => { nada = JSON.parse(opt.body); return { ok: true, json: async () => ({ texto: 'x' }) }; };
    d.getElementById('chatForm').dispatchEvent(new w.Event('submit', { cancelable: true }));
    await sleep(60);
    ok(nada === null, 'sem texto E sem anexo: nada é enviado');

    // truncamento
    const grande = new w.File(['x'.repeat(70000)], 'grande.txt', { type: 'text/plain' });
    await w.processarFiles([grande]);
    await sleep(80);
    ok(d.getElementById('anexosBox').textContent.includes('truncado'), 'arquivo acima de 60k chars é truncado com aviso');
    // 🌐 do chat
    d.getElementById('btnWeb').click();
    ok(d.getElementById('btnWeb').classList.contains('on'), '🌐 do chat liga modo pesquisa');
    d.getElementById('btnWeb').click();
    ok(!d.getElementById('btnWeb').classList.contains('on'), '🌐 desliga');
  }

  console.log('— 🗨️ RENDERIZAÇÃO DA FALA (fim do ** aparecendo) —');
  {
    const dom = carregar();
    const w = dom.window, d = w.document;
    w.__Q.chatMessages = [
      { role: 'assistant', content: 'Isso é **importante** e isso é *detalhe*' },
      { role: 'assistant', content: 'veja ```python\ncode``` e ## título e `código`' },
      { role: 'user', content: '**meu** texto *cru* fica igual' }
    ];
    w.renderMessages();
    const msgs = d.querySelectorAll('.msg');
    ok(msgs[0].querySelector('b') !== null && !msgs[0].textContent.includes('**'), 'assistant: **negrito** vira negrito de verdade');
    ok(msgs[0].querySelector('i') !== null, '*itálico* vira itálico');
    ok(!msgs[1].textContent.includes('```') && !msgs[1].textContent.includes('#'), 'assistant: cercos de código e marcas de título somem do texto');
    ok(msgs[2].textContent.includes('**meu**'), 'user: texto do aluno NUNCA é reinterpretado');
  }

  console.log('— 🔥 NADA DE CARA DE IA —');
  {
    ok(/font-family:'Atkinson Hyperlegible'/.test(html) && !/font-family:Inter|Inter,system-ui/.test(html), 'corpo em Atkinson (nada de Inter/system como personalidade)');
    ok(/'Caveat'/.test(html) && /fonts.googleapis.com\/css2\?family=Caveat/.test(html), 'giz manuscrito: Caveat carregada do Google Fonts');
    ok((html.match(/linear-gradient/g) || []).length === 0 && !/radial-gradient/.test(html), 'ZERO gradientes (nem glassmorphism)');
    ok(!/7c5cff|4aa3ff|VibeCode|#8b5cf6/i.test(html), 'zero roxo-lavanda de IA');
    ok(!/box-shadow:0 0 1[0-9]px/.test(html) && !/class="dot"/.test(html), 'zero bolinha brilhando / glow');
    ok(/border:10px solid var\(--moldura\)/.test(html) && /--moldura:#7a5230/.test(html), 'moldura de madeira (o primitivo da casa, repetido)');
    ok(/prefers-reduced-motion/.test(html), 'prefers-reduced-motion respeitado');
    ok(/rel="icon"/.test(html) && /viewBox='0 0 40 40'/.test(html) && !/🧑‍🏫/.test(html.split('</head>')[0]), 'favicon é logo SVG da lousa (sem emoji)');
    ok(!/ghp_[A-Za-z0-9]{20,}|sk-or-v1-|sk-ant-|AIzaSy|vcp_[A-Za-z0-9]{20,}/.test(html), 'zero segredo no index.html');
    ok(fs.existsSync(path.join(__dirname, '..', 'LICENSE')), 'LICENSE MIT presente');
    ok(!/<audio|AudioContext|new Audio\(/.test(html), 'zero som dentro do app (sem <audio>/WebAudio)');
    ok(/id="langBtn"/.test(html) && !/\.langbtn\{[^}]*position:absolute/.test(html), 'botão de idioma no header em fluxo normal (nunca absoluto)');
    ok(/quiz-agent-lang/.test(html), 'persistência quiz-agent-lang presente');
  }

  console.log('— BACKEND SERVERLESS (leitura, sem rede) —');
  {
    for (const f of ['quiz.js', 'corrigir.js', 'chat.js', 'ia.js']) {
      const src = fs.readFileSync(path.join(__dirname, '..', 'api', f), 'utf8');
      ok(/export default async function handler/.test(src), `api/${f} exporta handler Vercel`);
      ok(!/ghp_[A-Za-z0-9]{20,}|sk-or-v1-|sk-ant-|AIzaSy|vcp_[A-Za-z0-9]{20,}/.test(src), `api/${f}: zero segredo (tudo em env)`);
      ok(src.includes('text.pollinations.ai'), `api/${f}: Pollinations como último recurso`);
    }
    const quizSrc = fs.readFileSync(path.join(__dirname, '..', 'api', 'quiz.js'), 'utf8');
    const chatSrc = fs.readFileSync(path.join(__dirname, '..', 'api', 'chat.js'), 'utf8');
    ok(quizSrc.includes('pesquisarWeb') && quizSrc.includes('api.openalex.org'), 'api/quiz: pesquisa web (OpenAlex)');
    ok(chatSrc.includes('pesquisarWeb') && chatSrc.includes('wikipedia.org'), 'api/chat: pesquisa web (Wikipédia)');
    ok(chatSrc.includes('anexosSafe') && chatSrc.includes('<arquivo>'), 'api/chat: anexos injetados como <arquivo> explicado');
    const vcfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'));
    ok(vcfg.functions && vcfg.functions['api/*.js'] && vcfg.functions['api/*.js'].maxDuration === 30, 'vercel.json: maxDuration 30s (fim do timeout de 10s)');
    ok(/max_tokens: 2500/.test(chatSrc), 'api/chat: 2500 tokens (fala não corta mais no meio)');
    ok(/NUNCA use markdown de programador/.test(chatSrc) && /Termine SEMPRE o pensamento/.test(chatSrc), 'api/chat: formato WhatsApp + anti-corte no system');
    ok(!/Luke/.test(chatSrc), 'api/chat: zero exemplo "Luke"');
    ok(chatSrc.includes('learnflow'), 'api/chat: indica o Learnflow pra quem quer estudar melhor');
  }


  console.log('— 🌍 I18N: PICKER NA PRIMEIRA ABERTURA —');
  {
    const dom = carregar({ 'quiz-agent-lang': null });
    const w = dom.window, d = w.document;
    ok(!d.getElementById('langPicker').hidden, 'sem idioma salvo: picker aparece');
    const radios = [...d.querySelectorAll('input[name="pickerLang"]')];
    ok(radios.length === 2 && radios[0].value === 'en' && radios[0].checked, 'English pré-selecionado');
    ok(radios[1].value === 'pt-BR' && d.body.textContent.includes('Português (BR)'), 'opção Português (BR) presente');
    ok(d.querySelector('.picker').getAttribute('role') === 'dialog' && d.querySelector('.picker').getAttribute('aria-modal') === 'true', 'picker é dialog modal acessível (role/aria-modal)');
    ok(d.documentElement.lang === 'en', 'html lang=en no padrão');
    ok(d.title.includes('Quiz on the Chalkboard'), 'título em inglês no padrão');
    // fechar = English (e persiste)
    d.getElementById('pickerClose').click();
    ok(d.getElementById('langPicker').hidden, 'fechar esconde o picker');
    ok(w.localStorage.getItem('quiz-agent-lang') === 'en', 'fechar persiste English');
    ok(d.documentElement.lang === 'en' && d.getElementById('generateBtn').textContent.includes('Generate quiz'), 'interface segue em inglês após fechar');
  }
  {
    const dom = carregar({ 'quiz-agent-lang': null });
    const w = dom.window, d = w.document;
    const radioPt = d.querySelector('input[name="pickerLang"][value="pt-BR"]');
    radioPt.checked = true;
    radioPt.dispatchEvent(new w.Event('change', { bubbles: true }));
    ok(d.getElementById('pickerContinue').textContent === 'Continuar', 'prévia do picker troca o botão pra Continuar');
    d.getElementById('pickerContinue').click();
    ok(w.localStorage.getItem('quiz-agent-lang') === 'pt-BR', 'escolher Português persiste pt-BR');
    ok(d.documentElement.lang === 'pt-BR' && d.title.includes('Quiz na Lousa'), 'html lang e título acompanham pt-BR');
    ok(d.getElementById('generateBtn').textContent.includes('Gerar quiz'), 'interface inteira em pt-BR');
    ok(d.getElementById('langBtn').getAttribute('aria-label') === 'Mudar idioma', 'aria do botão de idioma em pt-BR');
  }
  {
    const dom = carregar({ 'quiz-agent-lang': 'en' });
    ok(dom.window.document.getElementById('langPicker').hidden, 'com idioma salvo: picker NÃO aparece');
  }

  console.log('— 🌍 I18N: TROCA IMEDIATA NO HEADER + ZERO PT EM EN —');
  {
    const dom = carregar({ 'quiz-agent-lang': 'en' });
    const w = dom.window, d = w.document;
    d.getElementById('mathDemo').click();
    ok(d.querySelector('#quiz .card .q').textContent.includes('positive divisors'), 'demo local em inglês');
    w.checkOne('q4'); // sem resposta -> aviso em EN
    ok(d.getElementById('fb-q4').textContent.includes('Type an answer'), 'aviso de resposta vazia em inglês');
    d.getElementById('ans-q4').value = '8x';
    w.checkOne('q4'); await sleep(80);
    ok(d.getElementById('fb-q4').textContent.includes('Correct'), 'feedback de acerto em inglês (corretor local)');
    ok(d.getElementById('messages').textContent.includes('teacher on duty'), 'saudação do chat em inglês');
    // zero string PT visível em EN (fora picker/menu, onde os nomes dos idiomas são bilíngues por design)
    const clone = d.body.cloneNode(true);
    clone.querySelector('#langPicker')?.remove();
    clone.querySelector('#langMenu')?.remove();
    clone.querySelectorAll('script').forEach(el => el.remove());
    const visivel = clone.textContent;
    const ptVazado = ['Gerar quiz','Categoria','Conversar com','professora de plantão','Aguardando','Limpar','questões','aproveitamento','Enviar','memória','Corrigir','Dica','respondidas','certas','Histórico','Personalizar','Anexar','Pesquisar na web','divisores positivos','primo ou composto']
      .filter(trecho => visivel.includes(trecho));
    ok(ptVazado.length === 0, 'zero string PT visível em EN' + (ptVazado.length ? ' (vazou: ' + ptVazado.join(', ') + ')' : ''));
    const ariaPt = [...d.querySelectorAll('[aria-label]')].map(el => el.getAttribute('aria-label'))
      .filter(a => /questão|idioma|Conversa|Mensagem|Anexar|Pontuação/.test(a));
    ok(ariaPt.length === 0, 'zero aria-label em PT no modo EN');
    // troca imediata EN -> pt-BR pelo menu do header, sem perder a demo/resposta
    d.getElementById('langBtn').click();
    ok(!d.getElementById('langMenu').hidden && d.getElementById('langBtn').getAttribute('aria-expanded') === 'true', 'menu de idioma abre com aria-expanded');
    d.querySelector('[data-lang-opt="pt-BR"]').click();
    ok(d.documentElement.lang === 'pt-BR' && w.localStorage.getItem('quiz-agent-lang') === 'pt-BR', 'troca imediata persiste pt-BR');
    ok(d.querySelector('#quiz .card .q').textContent.includes('divisores positivos'), 'demo troca de idioma junto');
    ok(d.getElementById('ans-q4').value === '8x', 'resposta digitada sobrevive à troca de idioma');
    ok(d.getElementById('okCount').textContent === '1', 'placar sobrevive à troca de idioma');
    ok(d.getElementById('tabChat').textContent.includes('Conversar'), 'abas em pt-BR após a troca');
    // e de volta pra EN
    d.getElementById('langBtn').click();
    d.querySelector('[data-lang-opt="en"]').click();
    ok(d.documentElement.lang === 'en' && d.getElementById('tabChat').textContent.includes('Chat with AI'), 'volta pra EN na hora');
  }

  console.log('— 🧪 SMOKE COM MOCK DA IA (gerar/responder/corrigir/chat, sem chave real) —');
  {
    const dom = carregar({ 'quiz-agent-lang': 'en' });
    const w = dom.window, d = w.document;
    const chamadas = [];
    w.fetch = async (url, opt) => {
      const body = JSON.parse(opt.body);
      chamadas.push({ url, body });
      if (url === '/api/quiz') return { ok: true, json: async () => ({ fonte: 'ia', modelo: 'mock/x', questoes: [{ id: 'q1', categoria: 'Geography', enunciado: 'What is the capital of France?', respostaEsperada: 'Paris', dica: 'City of light.' }] }) };
      if (url === '/api/corrigir') return { ok: true, json: async () => ({ correta: true, resumo: 'Exactly right.', explicacao: 'Paris is the capital of France.', respostaCorreta: 'Paris' }) };
      if (url === '/api/chat') return { ok: true, json: async () => ({ texto: 'Paris is the capital of France.' }) };
      throw new Error('url inesperada ' + url);
    };
    d.getElementById('categoria').value = 'geography';
    d.getElementById('agentForm').dispatchEvent(new w.Event('submit', { cancelable: true }));
    await sleep(80);
    ok(d.querySelectorAll('#quiz .card').length === 1, 'smoke: quiz gerado renderizou');
    ok(chamadas[0].body.lang === 'en', 'smoke: gerar leva lang=en');
    d.getElementById('ans-q1').value = 'Paris';
    w.checkOne('q1'); await sleep(80);
    ok(d.getElementById('fb-q1').classList.contains('ok') && d.getElementById('fb-q1').textContent.includes('Correct'), 'smoke: correção aprova e mostra em EN');
    ok(chamadas[1].body.lang === 'en', 'smoke: corrigir leva lang=en');
    d.getElementById('tabChat').click();
    d.getElementById('chatInput').value = 'What is the capital of France?';
    d.getElementById('chatForm').dispatchEvent(new w.Event('submit', { cancelable: true }));
    await sleep(80);
    const msgs = d.querySelectorAll('.msg');
    ok(msgs.length === 2 && msgs[1].textContent.includes('Paris is the capital'), 'smoke: chat respondeu');
    ok(chamadas[2].body.lang === 'en', 'smoke: chat leva lang=en');
  }

  console.log('— 🧪 BACKEND: PROMPTS SEGUEM O IDIOMA (handlers com fetch mockado) —');
  {
    const importar = async (arquivo) => {
      const src = fs.readFileSync(path.join(__dirname, '..', 'api', arquivo), 'utf8');
      return (await import('data:text/javascript,' + encodeURIComponent(src))).default;
    };
    const rodar = async (handler, body, respostaIA) => {
      const prompts = [];
      const fetchOriginal = global.fetch;
      global.fetch = async (url, opt) => {
        prompts.push(JSON.parse(opt.body).messages);
        return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: respostaIA } }] }) };
      };
      process.env.AI_API_KEY = 'chave-de-teste-mock';
      let status = 0, payload = null;
      const res = { status(c) { status = c; return this; }, json(o) { payload = o; return this; } };
      try { await handler({ method: 'POST', headers: {}, body }, res); }
      finally { global.fetch = fetchOriginal; delete process.env.AI_API_KEY; }
      return { status, payload, system: prompts[0]?.[0]?.content || '', user: prompts[0]?.[1]?.content || '' };
    };
    const quizH = await importar('quiz.js');
    let r = await rodar(quizH, { categoria: 'geography', quantidade: 1, nivel: 'easy', lang: 'en' },
      JSON.stringify({ titulo: 'Geo', questoes: [{ id: 'q1', categoria: 'Capitals', enunciado: 'Capital of France?', respostaEsperada: 'Paris', dica: 'Light.' }] }));
    ok(r.status === 200 && r.payload.questoes[0].enunciado.includes('Capital'), 'api/quiz EN: gera e devolve questões');
    ok(/writing in English/.test(r.system) && /Create a quiz/.test(r.user), 'api/quiz EN: prompt em inglês');
    r = await rodar(quizH, { categoria: 'geografia', quantidade: 1, nivel: 'easy', lang: 'pt-BR' },
      JSON.stringify({ titulo: 'Geo', questoes: [{ id: 'q1', categoria: 'Capitais', enunciado: 'Capital da França?', respostaEsperada: 'Paris', dica: 'Luz.' }] }));
    ok(/português do Brasil/.test(r.system) && /Crie um quiz/.test(r.user) && /Nível: fácil/.test(r.user), 'api/quiz pt-BR: prompt em português (nível traduzido)');
    const corrigirH = await importar('corrigir.js');
    r = await rodar(corrigirH, { questao: { enunciado: 'Capital of France?', respostaEsperada: 'Paris' }, respostaAluno: 'Paris', lang: 'en' },
      JSON.stringify({ correta: true, nota: 100, resumo: 'Right.', explicacao: 'Yes.', respostaCorreta: 'Paris' }));
    ok(r.payload.correta === true && /Grade open-ended answers in English/.test(r.system), 'api/corrigir EN: prompt em inglês e corrige');
    r = await rodar(corrigirH, { questao: { enunciado: 'Capital da França?', respostaEsperada: 'Paris' }, respostaAluno: 'Paris', lang: 'pt-BR' },
      JSON.stringify({ correta: true, nota: 100, resumo: 'Certo.', explicacao: 'Sim.', respostaCorreta: 'Paris' }));
    ok(/Corrija respostas abertas em português/.test(r.system), 'api/corrigir pt-BR: prompt em português');
    const chatH = await importar('chat.js');
    r = await rodar(chatH, { mensagens: [{ role: 'user', content: 'hi' }], lang: 'en' }, 'Hello!');
    ok(r.payload.texto === 'Hello!' && /Speak in English/.test(r.system) && /NEVER use programmer markdown/.test(r.system), 'api/chat EN: system em inglês com as mesmas regras');
    r = await rodar(chatH, { mensagens: [{ role: 'user', content: 'oi' }], lang: 'pt-BR' }, 'Olá!');
    ok(/Fale em português do Brasil/.test(r.system), 'api/chat pt-BR: system em português');
    const iaH = await importar('ia.js');
    r = await rodar(iaH, { pergunta: 'Capital of France?', respostaAluno: 'Paris', lang: 'en' }, 'Paris.');
    ok(/Speak in English/.test(r.system) && /Explain in English/.test(r.user), 'api/ia EN: tutor em inglês');
  }

  console.log(`\n═══ RESULTADO: ${pass} ✓ · ${fail} ✗ ═══`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('CRASH:', e); process.exit(1); });
