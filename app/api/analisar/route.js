import { GoogleGenAI } from "@google/genai";
import { montarSistema, ESQUEMA } from "@/lib/prompt";
import { CURRICULOS } from "@/lib/curriculos";

export const runtime = "nodejs";
export const maxDuration = 60;

// Modelo gratuito do Gemini. Se der erro de limite, troque por "gemini-3.5-flash-lite" na variável GEMINI_MODEL.
const MODELO = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const TIPOS_IMAGEM = ["image/jpeg", "image/png", "image/webp"];

export async function POST(req) {
  if (!process.env.GEMINI_API_KEY) {
    return Response.json({ erro: "GEMINI_API_KEY não configurada no servidor." }, { status: 500 });
  }

  // Senha simples opcional para que só você use a página.
  const senha = process.env.APP_PASSWORD;
  if (senha && req.headers.get("x-app-password") !== senha) {
    return Response.json({ erro: "Senha de acesso incorreta." }, { status: 401 });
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
    const resposta = await ai.models.generateContent({
      model: MODELO,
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
        modelo: MODELO,
        tokens_entrada: uso.promptTokenCount ?? 0,
        tokens_saida: (uso.candidatesTokenCount ?? 0) + (uso.thoughtsTokenCount ?? 0),
      },
    });
  } catch (e) {
    console.error(e);
    const status = e?.status;
    let msg = e?.message || "Erro ao falar com a IA.";
    if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(msg)) {
      msg = "Limite do plano gratuito do Gemini atingido. Espere um minuto e tente de novo (ou volte amanhã, se for o limite diário).";
    } else if (status === 400 && /API key/i.test(msg)) {
      msg = "Chave do Gemini inválida. Confira a GEMINI_API_KEY.";
    } else if (status === 404) {
      msg = `Modelo "${MODELO}" não encontrado. Troque a variável GEMINI_MODEL (ex.: gemini-3.5-flash-lite).`;
    }
    return Response.json({ erro: msg }, { status: 502 });
  }
}
