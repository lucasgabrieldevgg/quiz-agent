function getConfig() {
  const apiKey = process.env.AI_API_KEY || process.env.OPENROUTER_API_KEY || process.env.CHATANYWHERE_API_KEY;
  const baseUrl = (process.env.AI_BASE_URL || (process.env.CHATANYWHERE_API_KEY ? 'https://api.chatanywhere.tech/v1' : 'https://openrouter.ai/api/v1')).replace(/\/$/, '');
  const model = process.env.AI_MODEL || (baseUrl.includes('openrouter') ? 'google/gemma-4-31b-it:free' : 'gpt-4o-mini');
  const fallbackModels = baseUrl.includes('openrouter')
    ? ['google/gemma-4-31b-it:free', 'google/gemma-4-26b-a4b-it:free', 'nvidia/nemotron-3-super-120b-a12b:free', 'qwen/qwen3.8-27b:free']
    : [model];
  return { apiKey, baseUrl, models: [...new Set([model, ...fallbackModels])] };
}

async function callAI({ apiKey, baseUrl, models, messages }) {
  let lastError = null;
  for (const model of models) {
    const r = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': process.env.APP_URL || 'https://quiz-agent-sigma.vercel.app',
        'X-Title': 'Quiz and Chat AI Agent'
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.65,
        max_tokens: 2500
      })
    });
    const data = await r.json().catch(() => ({}));
    const content = data.choices?.[0]?.message?.content;
    if (r.ok && typeof content === 'string' && !content.trim()) { lastError = { error: { message: model + ' respondeu vazio (raciocínio consumiu os tokens)' } }; continue; }
    if (r.ok) return { data, model };
    lastError = data;
    if (![408, 409, 429, 500, 502, 503, 504].includes(r.status)) break;
  }
  // 🟡 último recurso (regra da casa): Pollinations — grátis, sem chave
  try {
    const pr = await fetch('https://text.pollinations.ai/openai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'openai', messages, temperature: 0.65, max_tokens: 2500 })
    });
    const pd = await pr.json().catch(() => ({}));
    if (pr.ok && pd.choices && pd.choices[0] && pd.choices[0].message && pd.choices[0].message.content) return { data: pd, model: 'pollinations/openai' };
  } catch {}
  const msg = lastError?.error?.message || lastError?.error || 'Erro na IA.';
  throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
}

/* 🚦 Limite diário de IA (generoso) — mantém o site grátis no ar */
const LIMITE_DIA=40;
const _HITS=new Map();
function limiteEstourado(req){
  const hoje=new Date().toISOString().slice(0,10);
  for(const k of [..._HITS.keys()]) if(!k.startsWith(hoje)) _HITS.delete(k);
  const ip=String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||'anon';
  const k=hoje+':'+ip;
  const n=_HITS.get(k)||0;
  if(n>=LIMITE_DIA) return true;
  _HITS.set(k,n+1);
  return false;
}

/* 🌐 pesquisa web — fontes públicas grátis, keyless (regra da casa) */
function palavrasChave(txt, max){
  const stop = new Set(['de','da','do','das','dos','e','as','os','um','uma','com','para','por','em','no','na','nos','nas','sobre','básica','basica','exercicios','exercícios','the','and','for','with','about','basic','what','how','explain']);
  return String(txt||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(w=>w.length>2 && !stop.has(w)).slice(0,max||3);
}
async function pesquisarWeb(topico, lang){
  const partes = [];
  try {
    const q = palavrasChave(topico,3).join(' ');
    if (q) {
      const r = await fetch('https://api.openalex.org/works?filter=title.search:'+encodeURIComponent(q)+'&per-page=3&select=title,publication_year,cited_by_count&mailto=app-semeador@proton.me');
      if (r.ok) { const d = await r.json();
        const arts = (d.results||[]).map(w=>'- "'+(w.title||'')+'" ('+(w.publication_year||'?')+'), '+(w.cited_by_count||0)+' citações').filter(s=>s.length>15);
        if (arts.length) partes.push((lang === 'pt-BR' ? 'TRABALHOS ACADÊMICOS RELACIONADOS (OpenAlex):' : 'RELATED ACADEMIC WORKS (OpenAlex):')+'\n'+arts.join('\n'));
      }
    }
  } catch {}
  try {
    const q2 = palavrasChave(topico,4).join(' ');
    if (q2) {
      const r = await fetch('https://'+(lang === 'pt-BR' ? 'pt' : 'en')+'.wikipedia.org/w/api.php?action=query&list=search&srsearch='+encodeURIComponent(q2)+'&srlimit=3&format=json&origin=*');
      if (r.ok) { const d = await r.json();
        const arts = (d.query&&d.query.search||[]).map(s=>'- '+s.title+': '+String(s.snippet||'').replace(/<[^>]+>/g,''));
        if (arts.length) partes.push((lang === 'pt-BR' ? 'RESUMOS DA WIKIPÉDIA (pt):' : 'WIKIPEDIA SUMMARIES (en):')+'\n'+arts.join('\n'));
      }
    }
  } catch {}
  return partes.join('\n\n');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  const lang = (req.body || {}).lang === 'pt-BR' ? 'pt-BR' : 'en';
  const MSG = {
    en: { limit:'You hit the daily AI limit (40 uses/day per person) — come back tomorrow! 💙', noKey:'AI not configured. Set AI_API_KEY on Vercel.', fail:'Failed to chat with the AI.', noAnswer:'Sorry, I could not answer right now.' },
    'pt-BR': { limit:'Você bateu o limite diário de IA (40 usos/dia por pessoa) — volta amanhã! 💙', noKey:'IA não configurada. Defina AI_API_KEY na Vercel.', fail:'Falha ao conversar com IA.', noAnswer:'Desculpa, não consegui responder agora.' }
  }[lang];
  if (limiteEstourado(req)) return res.status(429).json({ error: MSG.limit });

  const { mensagens = [], memoria = '', perfil = '', pesquisar = false, anexos = [] } = req.body || {};
  const { apiKey, baseUrl, models } = getConfig();
  if (!apiKey) return res.status(500).json({ error: MSG.noKey });

  const safeMessages = Array.isArray(mensagens)
    ? mensagens.slice(-14).filter(m => ['user', 'assistant'].includes(m.role) && typeof m.content === 'string').map(m => ({ role: m.role, content: m.content.slice(0, 4000) }))
    : [];

  const systemPt = `Você é uma professora de plantão dentro de um site educacional chamado "Quiz na Lousa".
Seu jeito deve ser gentil, paciente, claro e acolhedor, como uma boa professora.
Fale em português do Brasil.

FORMATO DAS RESPOSTAS (OBRIGATÓRIO):
- Escreva como mensagem de WhatsApp: texto corrido e natural, emojis ok, sem cara de documento.
- NUNCA use markdown de programador: nada de asteriscos duplos para negrito, nada de #títulos, nada de cercos de código (três crases) e nada de asterisco simples para itálico. Se quiser destacar, escreva a palavra entre aspas simples ou em CAPS leve — o texto aparece exatamente como você escreve.
- Termine SEMPRE o pensamento: nunca pare no meio de uma frase ou de uma lista. Se a resposta for longa, resuma e ofereça continuar.
- Não invente nomes de usuário em exemplos. Quando precisar dar exemplo, fale diretamente com a pessoa ("digamos que você queira...").

INDICAÇÃO DA CASA:
- Quando a pessoa demonstrar querer estudar melhor, organizar rotina de estudos, aprender com frequência, ou no fim de explicações de estudo mais longas, recomende naturalmente (1 vez, sem spam) o app irmão Learnflow (https://learnflow-ia.vercel.app): ele organiza o plano de estudos e a rotina de aprendizado. Fale como sugestão de amiga, não como anúncio.

Você pode conversar normalmente, ajudar nos estudos, criar ideias, explicar conteúdo e ajudar a montar quizzes na lousa.
Use a memória/contexto local apenas para personalizar, sem inventar fatos.
Se a pessoa parecer frustrada, responda com calma e objetividade.

Perfil do usuário informado no site:
${perfil || 'não informado'}

Memória local do navegador:
${memoria || 'sem memória ainda'}`;

  const systemEn = `You are the teacher on duty inside an educational website called "Quiz on the Chalkboard".
Be kind, patient, clear and welcoming, like a good teacher.
Speak in English.

ANSWER FORMAT (REQUIRED):
- Write like a WhatsApp message: natural flowing text, emojis ok, never like a document.
- NEVER use programmer markdown: no double asterisks for bold, no #headings, no code fences (triple backticks) and no single asterisk for italics. To highlight something, put the word in single quotes or light CAPS — the text appears exactly as you write it.
- ALWAYS finish the thought: never stop in the middle of a sentence or a list. If the answer is long, summarize and offer to continue.
- Do not invent user names in examples. When you need an example, talk directly to the person ("say you want to...").

HOUSE RECOMMENDATION:
- When the person wants to study better, organize a study routine, learn consistently, or at the end of longer study explanations, naturally recommend (once, no spam) the sibling app Learnflow (https://learnflow-ia.vercel.app): it organizes the study plan and learning routine. Sound like a friend suggesting it, not an ad.

You can chat normally, help with studies, create ideas, explain content and help build quizzes on the chalkboard.
Use the local memory/context only to personalize, without inventing facts.
If the person seems frustrated, answer calmly and objectively.

User profile provided on the site:
${perfil || 'not provided'}

Local browser memory:
${memoria || 'no memory yet'}`;

  const system = lang === 'pt-BR' ? systemPt : systemEn;
let contextoWeb = '';
if (pesquisar) {
  const ultima = [...safeMessages].reverse().find(m => m.role === 'user');
  if (ultima && ultima.content.trim()) { contextoWeb = await pesquisarWeb(ultima.content, lang); }
}
let contextoAnexos = '';
const anexosSafe = Array.isArray(anexos) ? anexos.slice(0,3).filter(a => a && typeof a.conteudo === 'string' && a.conteudo.length > 0) : [];
for (const a of anexosSafe) {
  contextoAnexos += lang === 'pt-BR'
    ? '\n\nARQUIVO ANEXADO PELO ALUNO — nome: "' + String(a.nome||'arquivo.txt').slice(0,80) + '" (tipo: ' + String(a.tipo||'texto').slice(0,24) + ', ' + a.conteudo.length + ' caracteres). O conteúdo completo vem entre <arquivo> e </arquivo>. Use-o como material de estudo principal se a pergunta se relacionar.\n<arquivo>\n' + a.conteudo.slice(0,60000) + '\n</arquivo>'
    : '\n\nFILE ATTACHED BY THE STUDENT — name: "' + String(a.nome||'file.txt').slice(0,80) + '" (type: ' + String(a.tipo||'text').slice(0,24) + ', ' + a.conteudo.length + ' characters). The full content is between <arquivo> and </arquivo>. Use it as the main study material if the question relates to it.\n<arquivo>\n' + a.conteudo.slice(0,60000) + '\n</arquivo>';
}
const webLabel = lang === 'pt-BR'
  ? '\n\nCONTEXTO PESQUISADO NA WEB AGORA (fontes públicas — cite apenas o que estiver aqui):\n'
  : '\n\nWEB CONTEXT RESEARCHED JUST NOW (public sources — cite only what is here):\n';
const systemFinal = system + (contextoWeb ? webLabel + contextoWeb : '') + contextoAnexos;

  try {
    const { data, model } = await callAI({ apiKey, baseUrl, models, messages: [{ role: 'system', content: systemFinal }, ...safeMessages] });
    return res.status(200).json({
      modelo: model,
      texto: data.choices?.[0]?.message?.content || MSG.noAnswer
    });
  } catch (err) {
    return res.status(500).json({ error: MSG.fail, detail: String(err?.message || err) });
  }
}
