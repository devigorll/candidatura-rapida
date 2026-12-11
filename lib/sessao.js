// Sessão de login simples: um cookie assinado (HMAC) que só o servidor consegue criar.
// Funciona tanto no proxy quanto nas rotas da API (usa a Web Crypto do próprio Node/Edge).

export const COOKIE_SESSAO = "cr_sessao";
export const DURACAO_SESSAO_DIAS = 90;

// O segredo vem da própria senha (ou de SESSION_SECRET, se existir).
// Trocar a APP_PASSWORD desconecta todos os aparelhos.
function segredo() {
  return process.env.SESSION_SECRET || process.env.APP_PASSWORD || "";
}

export function loginAtivo() {
  return Boolean(process.env.APP_PASSWORD);
}

const codificador = new TextEncoder();

function paraHex(buffer) {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function assinar(texto) {
  const chave = await crypto.subtle.importKey(
    "raw",
    codificador.encode(segredo()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return paraHex(await crypto.subtle.sign("HMAC", chave, codificador.encode(texto)));
}

// Comparação em tempo constante, para não vazar informação pelo tempo de resposta.
export function iguais(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const x = codificador.encode(a);
  const y = codificador.encode(b);
  let dif = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) dif |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return dif === 0;
}

export async function criarToken() {
  const expira = Date.now() + DURACAO_SESSAO_DIAS * 24 * 60 * 60 * 1000;
  return `${expira}.${await assinar(`sessao:${expira}`)}`;
}

export async function tokenValido(token) {
  if (!loginAtivo()) return true;
  if (!token || typeof token !== "string") return false;
  const [expira, assinatura] = token.split(".");
  if (!/^\d+$/.test(expira || "") || Number(expira) < Date.now()) return false;
  return iguais(assinatura, await assinar(`sessao:${expira}`));
}

export function opcoesCookie(maxAgeSegundos) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSegundos,
  };
}
