// iaModular.js

export function resumirTexto(pergunta, texto) {
  const palavrasChave = pergunta.toLowerCase().split(/\W+/).filter(p => p.length > 2);
  const frases = texto.match(/[^.!?]+[.!?]/g) || [texto];

  let melhorFrase = "", maiorPontuacao = 0;

  for (const frase of frases) {
    const palavras = frase.toLowerCase().split(/\W+/);
    const pontuacao = palavrasChave.reduce((p, w) => p + (palavras.includes(w) ? 1 : 0), 0);

    if (pontuacao > maiorPontuacao) {
      maiorPontuacao = pontuacao;
      melhorFrase = frase.trim();
    }
  }

  return melhorFrase || frases[0];
}

export function responderPergunta(pergunta, textos) {
  let melhorResposta = "", maiorRelevancia = 0;

  for (const texto of textos) {
    const resposta = resumirTexto(pergunta, texto);
    const relevancia = resposta.split(/\W+/).filter(p => pergunta.includes(p)).length;

    if (relevancia > maiorRelevancia) {
      maiorRelevancia = relevancia;
      melhorResposta = resposta;
    }
  }

  return melhorResposta || "Não consegui encontrar uma resposta clara.";
}

export function iaReativa(pergunta) {
  const p = pergunta.toLowerCase();

  if (p.includes("olá") || p.includes("oi")) return "Olá! Em que posso ajudar?";
  if (p.includes("quem é você")) return "Sou uma IA local desenvolvida para responder e resumir informações.";
  if (p.includes("ajuda")) return "Você pode me fazer perguntas ou pedir um resumo de algum texto.";
  if (p.includes("tchau") || p.includes("até mais")) return "Até mais! Volte quando quiser.";

  return null; // Não respondeu de forma reativa
}

// Interface genérica que une tudo
export function responder(pergunta, contexto = []) {
  const respostaReativa = iaReativa(pergunta);
  if (respostaReativa) return respostaReativa;

  if (Array.isArray(contexto)) {
    return responderPergunta(pergunta, contexto);
  } else if (typeof contexto === "string") {
    return resumirTexto(pergunta, contexto);
  } else {
    return "Não entendi sua pergunta.";
  }
}
