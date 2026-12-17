function jsonFromText(text) {
  const clean = String(text || '').trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  try { return JSON.parse(clean); } catch {}
  const match = clean.match(/\{[\s\S]*\}/);
  if (match) return JSON.parse(match[0]);
  throw new Error('AI did not return valid JSON / A IA não retornou JSON válido.');
}

function getConfig() {
  const apiKey = process.env.AI_API_KEY || process.env.OPENROUTER_API_KEY || process.env.CHATANYWHERE_API_KEY;
  const baseUrl = (process.env.AI_BASE_URL || (process.env.CHATANYWHERE_API_KEY ? 'https://api.chatanywhere.tech/v1' : 'https://openrouter.ai/api/v1')).replace(/\/$/, '');
  const model = process.env.AI_MODEL || (baseUrl.includes('openrouter') ? 'google/gemma-4-31b-it:free' : 'gpt-4o-mini');
  const fallbackModels = baseUrl.includes('openrouter')
    ? ['google/gemma-4-31b-it:free', 'google/gemma-4-26b-a4b-it:free', 'nvidia/nemotron-3-super-120b-a12b:free', 'qwen/qwen3.8-27b:free']
    : [model];
  return { apiKey, baseUrl, models: [...new Set([model, ...fallbackModels])] };
}

async function callAI({ apiKey, baseUrl, models, messages, max_tokens, temperature }) {
  let lastError = null;
  for (const model of models) {
    const r = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': process.env.APP_URL || 'https://quiz-agent-sigma.vercel.app',
        'X-Title': 'Quiz AI Agent'
      },
      body: JSON.stringify({ model, messages, temperature, max_tokens, response_format: { type: 'json_object' } })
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
      body: JSON.stringify({ model: 'openai', messages, temperature, max_tokens })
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
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  const lang = (req.body || {}).lang === 'pt-BR' ? 'pt-BR' : 'en';
  const MSG = {
    en: { limit:'You hit the daily AI limit (40 uses/day per person) — come back tomorrow! 💙', needQuestion:'Field questao.enunciado is required.', emptyAnswer:'Empty student answer.', noKey:'AI not configured. Set AI_API_KEY on Vercel.', fail:'Failed to grade with AI.' },
    'pt-BR': { limit:'Você bateu o limite diário de IA (40 usos/dia por pessoa) — volta amanhã! 💙', needQuestion:'Campo questao.enunciado é obrigatório.', emptyAnswer:'Resposta do aluno vazia.', noKey:'IA não configurada. Defina AI_API_KEY na Vercel.', fail:'Falha ao corrigir com IA.' }
  }[lang];
  if (limiteEstourado(req)) return res.status(429).json({ error: MSG.limit });

  const { questao, respostaAluno } = req.body || {};
  if (!questao?.enunciado) return res.status(400).json({ error: MSG.needQuestion });
  if (!String(respostaAluno || '').trim()) return res.status(400).json({ error: MSG.emptyAnswer });

  const { apiKey, baseUrl, models } = getConfig();
  if (!apiKey) return res.status(500).json({ error: MSG.noKey });

  const messages = lang === 'pt-BR' ? [
    { role: 'system', content: 'Você é um agente corretor de quizzes. Corrija respostas abertas em português do Brasil. Aceite respostas equivalentes, variações de notação e pequenos erros de formatação. Seja justo, mas não aceite resposta conceitualmente errada. Retorne APENAS JSON válido.' },
    { role: 'user', content: `Corrija a resposta do aluno.
Categoria: ${questao.categoria || 'não informada'}
Pergunta: ${questao.enunciado}
Resposta esperada/critérios: ${questao.respostaEsperada || 'não informado'}
Resposta do aluno: ${respostaAluno}

Formato obrigatório:
{"correta":true,"nota":0,"resumo":"frase curta","explicacao":"explicação didática curta","respostaCorreta":"resposta ideal"}` }
  ] : [
    { role: 'system', content: 'You are a quiz-grading agent. Grade open-ended answers in English. Accept equivalent answers, notation variations and small formatting slips. Be fair, but do not accept a conceptually wrong answer. Return ONLY valid JSON.' },
    { role: 'user', content: `Grade the student answer.
Category: ${questao.categoria || 'not given'}
Question: ${questao.enunciado}
Expected answer/criteria: ${questao.respostaEsperada || 'not given'}
Student answer: ${respostaAluno}

Required format:
{"correta":true,"nota":0,"resumo":"short sentence in English","explicacao":"short teaching explanation in English","respostaCorreta":"ideal answer"}` }
  ];

  try {
    const { data, model } = await callAI({ apiKey, baseUrl, models, messages, temperature: 0.15, max_tokens: 700 });
    const parsed = jsonFromText(data.choices?.[0]?.message?.content || '');
    return res.status(200).json({
      modelo: model,
      correta: !!parsed.correta,
      nota: Number(parsed.nota || (parsed.correta ? 100 : 0)),
      resumo: parsed.resumo || '',
      explicacao: parsed.explicacao || '',
      respostaCorreta: parsed.respostaCorreta || questao.respostaEsperada || ''
    });
  } catch (err) {
    return res.status(500).json({ error: MSG.fail, detail: String(err?.message || err) });
  }
}
