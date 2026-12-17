// Compatibilidade: endpoint genérico de tutor IA.
// Preferencialmente use /api/quiz e /api/corrigir.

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
  if (limiteEstourado(req)) return res.status(429).json({ error: (req.body || {}).lang === 'pt-BR' ? 'Você bateu o limite diário de IA (40 usos/dia por pessoa) — volta amanhã! 💙' : 'You hit the daily AI limit (40 uses/day per person) — come back tomorrow! 💙' });

  const apiKey = process.env.AI_API_KEY || process.env.OPENROUTER_API_KEY || process.env.CHATANYWHERE_API_KEY;
  const baseUrl = (process.env.AI_BASE_URL || (process.env.CHATANYWHERE_API_KEY ? 'https://api.chatanywhere.tech/v1' : 'https://openrouter.ai/api/v1')).replace(/\/$/, '');
  const model = process.env.AI_MODEL || (baseUrl.includes('openrouter') ? 'google/gemma-4-31b-it:free' : 'gpt-4o-mini');

  if (!apiKey) return res.status(500).json({ error: lang === 'pt-BR' ? 'Defina AI_API_KEY na Vercel.' : 'Set AI_API_KEY on Vercel.' });

  const { mensagem, pergunta, respostaAluno, resultado } = req.body || {};
  const lang = (req.body || {}).lang === 'pt-BR' ? 'pt-BR' : 'en';
  const prompt = mensagem || (lang === 'pt-BR'
    ? `Explique em português, de forma curta e didática. Pergunta: ${pergunta || ''}. Resposta do aluno: ${respostaAluno || ''}. Resultado: ${resultado || ''}.`
    : `Explain in English, briefly and clearly. Question: ${pergunta || ''}. Student answer: ${respostaAluno || ''}. Result: ${resultado || ''}.`);
  const systemTutor = lang === 'pt-BR'
    ? 'Você é um tutor educacional claro, gentil e objetivo. Fale em português do Brasil.'
    : 'You are a clear, kind and objective educational tutor. Speak in English.';

  try {
    const r = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': process.env.APP_URL || 'https://vercel.app',
        'X-Title': 'Quiz AI Agent'
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemTutor },
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 400
      })
    });
    const data = await r.json();
    const _vazio = !data.choices?.[0]?.message?.content?.trim();
    if (!r.ok || _vazio) {
      // 🟡 último recurso (regra da casa): Pollinations — grátis, sem chave
      try {
        const pr = await fetch('https://text.pollinations.ai/openai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'openai', messages: [
            { role: 'system', content: systemTutor },
            { role: 'user', content: prompt }
          ], temperature: 0.3, max_tokens: 400 })
        });
        const pd = await pr.json().catch(() => ({}));
        if (pr.ok && pd.choices?.[0]?.message?.content) return res.status(200).json({ texto: pd.choices[0].message.content, modelo: 'pollinations/openai' });
      } catch {}
      if (!r.ok) return res.status(r.status).json(data);
    }
    return res.status(200).json({ texto: data.choices?.[0]?.message?.content || 'Sem resposta.' });
  } catch (err) {
    return res.status(500).json({ error: lang === 'pt-BR' ? 'Falha ao chamar a IA.' : 'Failed to call the AI.', detail: String(err?.message || err) });
  }
}
