import { NextResponse } from "next/server";
import { COOKIE_SESSAO, loginAtivo, tokenValido } from "@/lib/sessao";

// Antes de abrir qualquer página ou chamar a API, confere se o Igor está logado.
export async function proxy(req) {
  if (!loginAtivo()) return NextResponse.next();

  const { pathname } = req.nextUrl;
  const logado = await tokenValido(req.cookies.get(COOKIE_SESSAO)?.value);

  if (pathname === "/login") {
    return logado ? NextResponse.redirect(new URL("/", req.url)) : NextResponse.next();
  }
  if (logado) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return Response.json({ erro: "Sua sessão expirou. Entre de novo." }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  // Deixa de fora: login/logout, arquivos internos do Next e ícones/imagens da marca.
  matcher: ["/((?!api/login|api/sair|_next/|favicon.ico|icon.svg|apple-icon.png|marca/).*)"],
};
