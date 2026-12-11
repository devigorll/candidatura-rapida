import { GoogleGenAI } from "@google/genai";
import { montarSistema, ESQUEMA } from "@/lib/prompt";
import { CURRICULOS } from "@/lib/curriculos";
import { COOKIE_SESSAO, tokenValido } from "@/lib/sessao";

export const runtime = "nodejs";
export const maxDuration = 60;

// Modelo principal do Gemini (plano gratuito) e modelos reserva, usados quando o principal está sobrecarregado.
const MODELO = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const RESERVAS = (process.env.GEMINI_MODELOS_RESERVA ?? "gemini-3.6-flash,gemini-3.5-flash-lite")
  .split(",")
  .map((m) => m.trim())
  .filter((m) => m && m !== MODELO);

// Erros passageiros do lado do Google: vale tentar de novo ou trocar de modelo.
function erroPassageiro(e) {
  const status = e?.status;
  const msg = String(e?.message || "");
  return status === 503 || status === 500 || status === 504 || /UNAVAILABLE|high demand|overloaded|DEADLINE_EXCEEDED/i.test(msg);
}
function limiteAtingido(e) {
  return e?.status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(String(e?.message || ""));
}
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Tenta o modelo principal 2 vezes (com uma pausa) e depois cada reserva uma vez,
// sem passar do tempo máximo da função no Vercel.
async function gerarComReserva(ai, pedido) {
  const inicio = Date.now();
  const tentativas = [MODELO, MODELO, ...RESERVAS];
  let ultimoErro;
  for (let i = 0; i < tentativas.length; i++) {
    const modelo = tentativas[i];
    if (i > 0 && Date.now() - inicio > 35_000) break;
    try {
      const resposta = await ai.models.generateContent({ ...pedido, model: modelo });
      return { resposta, modelo };
    } catch (e) {
      ultimoErro = e;
      const podeTrocar = erroPassageiro(e) || (limiteAtingido(e) && modelo !== MODELO) || e?.status === 404;
      // Limite do plano grátis no modelo principal: pula direto para a reserva (tem cota separada).
      if (limiteAtingido(e) && modelo === MODELO) {
        const proxima = tentativas.findIndex((m, j) => j > i && m !== MODELO);
        if (proxima === -1) throw e;
        i = proxima - 1;
        continue;
      }
      if (!podeTrocar) throw e;
      console.warn(`Gemini: ${modelo} falhou (${e?.status || "?"}). Tentando de novo…`);
      if (erroPassageiro(e) && i < tentativas.length - 1) await esperar(1500 + Math.random() * 1000);
    }
  }
  throw ultimoErro;
}
const TIPOS_IMAGEM = ["image/jpeg", "image/png", "image/webp"];

export async function POST(req) {
  if (!process.env.GEMINI_API_KEY) {
    return Response.json({ erro: "GEMINI_API_KEY não configurada no servidor." }, { status: 500 });
  }

  // Só quem fez login (cookie de sessão) usa a API. O proxy.js já barra antes; aqui é a segunda trava.
  if (!(await tokenValido(req.cookies.get(COOKIE_SESSAO)?.value))) {
    return Response.json({ erro: "Sua sessão expirou. Entre de novo." }, { status: 401 });
  }

  let corpo;
  try {
    corpo = await req.json();
  } catch {
    return Response.json({ erro: "Requisição inválida." }, { status: 400 });
  }

  const { texto = "", imagens = [], forcarArea = "auto" } = corpo;
  if (!texto.trim() && imagens.length === 0) {
    return Response.json({ erro: "Cole o texto da vaga ou envie uma foto." }, { status: 400 });
  }
  if (imagens.length > 4) {
    return Response.json({ erro: "Envie no máximo 4 imagens por vaga." }, { status: 400 });
  }

  const partes = [];
  for (const img of imagens) {
    if (!TIPOS_IMAGEM.includes(img.tipo) || typeof img.base64 !== "string") {
      return Response.json({ erro: "Formato de imagem não suportado." }, { status: 400 });
    }
    partes.push({ inlineData: { mimeType: img.tipo, data: img.base64 } });
  }

  let pedido = "Analise a vaga abaixo e prepare a candidatura.";
  if (forcarArea === "ti" || forcarArea === "admin") {
    pedido += ` Use obrigatoriamente o currículo "${forcarArea}".`;
  }
  if (texto.trim()) pedido += `\n\n<vaga>\n${texto.trim().slice(0, 12000)}\n</vaga>`;
  else pedido += " A vaga está na(s) imagem(ns).";
  partes.push({ text: pedido });

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const { resposta, modelo } = await gerarComReserva(ai, {
      contents: [{ role: "user", parts: partes }],
      config: {
        systemInstruction: montarSistema(),
        responseMimeType: "application/json",
        responseJsonSchema: ESQUEMA,
        temperature: 0.6,
        maxOutputTokens: 8192,
      },
    });

    const bruto = resposta.text || "";
    let dados;
    try {
      dados = JSON.parse(bruto.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    } catch {
      throw new Error("A IA respondeu num formato inesperado. Tente de novo.");
    }

    const area = dados.area === "admin" ? "admin" : "ti";
    const uso = resposta.usageMetadata || {};

    return Response.json({
      ...dados,
      pontos_fortes: dados.pontos_fortes || [],
      lacunas: dados.lacunas || [],
      dicas: dados.dicas || [],
      candidatura: dados.candidatura || { canal: "nao_informado", whatsapp: "", email: "", link: "", recrutador: "" },
      area,
      curriculo: { nome: CURRICULOS[area].nome, arquivo: CURRICULOS[area].arquivo },
      uso: {
        modelo,
        tokens_entrada: uso.promptTokenCount ?? 0,
        tokens_saida: (uso.candidatesTokenCount ?? 0) + (uso.thoughtsTokenCount ?? 0),
      },
    });
  } catch (e) {
    console.error(e);
    const status = e?.status;
    let msg = e?.message || "Erro ao falar com a IA.";
    if (erroPassageiro(e)) {
      msg = "Os servidores do Gemini estão sobrecarregados agora (isso é do lado do Google e costuma passar em poucos minutos). Já tentei de novo e com outro modelo, sem sucesso. Espere um pouco e clique em Gerar candidatura outra vez.";
    } else if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(msg)) {
      msg = "Limite do plano gratuito do Gemini atingido. Espere um minuto e tente de novo (ou volte amanhã, se for o limite diário).";
    } else if (status === 400 && /API key/i.test(msg)) {
      msg = "Chave do Gemini inválida. Confira a GEMINI_API_KEY.";
    } else if (status === 404) {
      msg = `Modelo "${MODELO}" não encontrado. Troque a variável GEMINI_MODEL (ex.: gemini-3.5-flash-lite).`;
    }
    return Response.json({ erro: msg }, { status: 502 });
  }
}
