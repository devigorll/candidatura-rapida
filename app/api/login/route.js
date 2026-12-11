import { cookies } from "next/headers";
import { COOKIE_SESSAO, DURACAO_SESSAO_DIAS, criarToken, iguais, loginAtivo, opcoesCookie } from "@/lib/sessao";

export const runtime = "nodejs";

export async function POST(req) {
  if (!loginAtivo()) return Response.json({ ok: true });

  let senha = "";
  try {
    ({ senha = "" } = await req.json());
  } catch {}

  if (!iguais(String(senha), process.env.APP_PASSWORD)) {
    // Pequena pausa para dificultar quem tenta adivinhar a senha.
    await new Promise((r) => setTimeout(r, 800));
    return Response.json({ erro: "Senha incorreta." }, { status: 401 });
  }

  (await cookies()).set(COOKIE_SESSAO, await criarToken(), opcoesCookie(DURACAO_SESSAO_DIAS * 24 * 60 * 60));
  return Response.json({ ok: true });
}
