"use client";

import { useState } from "react";
import AlternarTema from "../componentes/AlternarTema";
import { Logo } from "../componentes/Marca";
import { Alerta, Cadeado } from "../componentes/Icones";

export default function Login() {
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [entrando, setEntrando] = useState(false);

  async function entrar(e) {
    e.preventDefault();
    setErro("");
    setEntrando(true);
    try {
      const r = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha }),
      });
      const dados = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(dados.erro || "Não consegui entrar. Tente de novo.");
      // Limpa a senha antiga que ficava salva no navegador (versão anterior).
      try { localStorage.removeItem("cr_senha"); } catch {}
      window.location.replace("/");
    } catch (e) {
      setErro(e.message);
      setEntrando(false);
    }
  }

  return (
    <main className="container login">
      <nav className="barra">
        <Logo />
        <AlternarTema />
      </nav>

      <form className="card login-card" onSubmit={entrar}>
        <h1><Cadeado tamanho={22} /> Entrar</h1>
        <p className="sub">Digite sua senha uma vez. Este aparelho fica conectado por 90 dias.</p>
        <label className="rotulo" htmlFor="senha">Senha</label>
        <input
          id="senha"
          className="campo"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />
        <button className="btn btn-pri login-botao" type="submit" disabled={entrando || !senha}>
          {entrando ? "Entrando…" : "Entrar"}
        </button>
        {erro && (
          <p className="erro" role="alert">
            <Alerta tamanho={16} />
            <span>{erro}</span>
          </p>
        )}
      </form>
    </main>
  );
}
