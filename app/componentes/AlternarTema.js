"use client";

import { useEffect, useState } from "react";
import { Lua, Sol } from "./Icones";

// O tema inicial é aplicado antes da pintura por um script em layout.js
// (lê "cr_tema" do localStorage ou, sem escolha salva, a preferência do sistema).
export const CHAVE_TEMA = "cr_tema";

export default function AlternarTema() {
  const [tema, setTema] = useState(null);

  useEffect(() => {
    setTema(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }, []);

  function alternar() {
    const novo = tema === "dark" ? "light" : "dark";
    const raiz = document.documentElement;
    raiz.classList.add("trocando-tema");
    raiz.dataset.theme = novo;
    try {
      localStorage.setItem(CHAVE_TEMA, novo);
    } catch {}
    setTema(novo);
    window.setTimeout(() => raiz.classList.remove("trocando-tema"), 250);
  }

  const escuro = tema === "dark";
  return (
    <button
      type="button"
      className="btn-icone"
      onClick={alternar}
      aria-label={escuro ? "Usar tema claro" : "Usar tema escuro"}
      title={escuro ? "Tema claro" : "Tema escuro"}
    >
      {tema === null ? <span style={{ width: 18, height: 18 }} /> : escuro ? <Sol /> : <Lua />}
    </button>
  );
}
