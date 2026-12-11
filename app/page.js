"use client";

import { useEffect, useRef, useState } from "react";

const MAX_LADO = 1600;

function comprimirImagem(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => {
      const img = new Image();
      img.onload = () => {
        const escala = Math.min(1, MAX_LADO / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        resolve({ tipo: "image/jpeg", base64: dataUrl.split(",")[1], preview: dataUrl, nome: arquivo.name || "imagem" });
      };
      img.onerror = reject;
      img.src = leitor.result;
    };
    leitor.onerror = reject;
    leitor.readAsDataURL(arquivo);
  });
}

function lerLocal(chave, padrao) {
  try {
    const v = localStorage.getItem(chave);
    return v ? JSON.parse(v) : padrao;
  } catch {
    return padrao;
  }
}
function salvarLocal(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {}
}

function BotaoCopiar({ texto, rotulo = "Copiar" }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      className="btn btn-sec"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setOk(true);
          setTimeout(() => setOk(false), 1500);
        } catch {}
      }}
    >
      {ok ? "Copiado ✓" : rotulo}
    </button>
  );
}

function corCompat(n) {
  if (n >= 75) return "alta";
  if (n >= 50) return "media";
  return "baixa";
}

export default function Home() {
  const [texto, setTexto] = useState("");
  const [imagens, setImagens] = useState([]);
  const [area, setArea] = useState("auto");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [res, setRes] = useState(null);
  const [historico, setHistorico] = useState([]);
  const [senha, setSenha] = useState("");
  const [pedirSenha, setPedirSenha] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const inputArquivo = useRef(null);

  useEffect(() => {
    setHistorico(lerLocal("cr_historico", []));
    setSenha(lerLocal("cr_senha", ""));
  }, []);

  async function adicionarArquivos(lista) {
    const arquivos = Array.from(lista).filter((f) => f.type.startsWith("image/"));
    if (!arquivos.length) return;
    try {
      const novas = await Promise.all(arquivos.map(comprimirImagem));
      setImagens((atual) => [...atual, ...novas].slice(0, 4));
    } catch {
      setErro("Não consegui ler essa imagem.");
    }
  }

  useEffect(() => {
    function aoColar(e) {
      const itens = Array.from(e.clipboardData?.items || []);
      const arquivos = itens.filter((i) => i.type.startsWith("image/")).map((i) => i.getAsFile());
      if (arquivos.length) {
        e.preventDefault();
        adicionarArquivos(arquivos);
      }
    }
    window.addEventListener("paste", aoColar);
    return () => window.removeEventListener("paste", aoColar);
  }, []);

  async function gerar() {
    setErro("");
    setRes(null);
    setCarregando(true);
    try {
      const r = await fetch("/api/analisar", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-app-password": senha },
        body: JSON.stringify({
          texto,
          forcarArea: area,
          imagens: imagens.map(({ tipo, base64 }) => ({ tipo, base64 })),
        }),
      });
      const dados = await r.json();
      if (r.status === 401) {
        setPedirSenha(true);
        throw new Error(dados.erro);
      }
      if (!r.ok) throw new Error(dados.erro || "Erro inesperado.");
      setRes(dados);
      const item = { ...dados, quando: new Date().toISOString() };
      const novo = [item, ...historico].slice(0, 15);
      setHistorico(novo);
      salvarLocal("cr_historico", novo);
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }

  function limpar() {
    setTexto("");
    setImagens([]);
    setRes(null);
    setErro("");
  }

  const c = res?.candidatura;
  const linkWhats =
    res && c?.whatsapp
      ? `https://wa.me/55${c.whatsapp.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "")}?text=${encodeURIComponent(res.mensagem_whatsapp)}`
      : res
      ? `https://wa.me/?text=${encodeURIComponent(res.mensagem_whatsapp)}`
      : "";
  const linkEmail = res
    ? `mailto:${c?.email || ""}?subject=${encodeURIComponent(res.email_assunto)}&body=${encodeURIComponent(res.email_corpo)}`
    : "";

  return (
    <main className="container">
      <header className="topo">
        <div className="logo">⚡</div>
        <div>
          <h1>Candidatura Rápida</h1>
          <p className="sub">Cole a vaga ou a foto do grupo. A IA escolhe o currículo certo e escreve a mensagem.</p>
        </div>
      </header>

      <section className="card">
        <label className="rotulo">Descrição da vaga</label>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Cole aqui o texto da vaga (do WhatsApp, LinkedIn, Instagram...)"
          rows={7}
        />

        <div
          className={`drop ${arrastando ? "ativo" : ""}`}
          onClick={() => inputArquivo.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastando(false);
            adicionarArquivos(e.dataTransfer.files);
          }}
        >
          <input
            ref={inputArquivo}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              adicionarArquivos(e.target.files);
              e.target.value = "";
            }}
          />
          <span>📷 Arraste a foto da vaga, clique para escolher ou cole com <kbd>Ctrl</kbd>+<kbd>V</kbd></span>
        </div>

        {imagens.length > 0 && (
          <div className="miniaturas">
            {imagens.map((img, i) => (
              <div key={i} className="mini">
                <img src={img.preview} alt={img.nome} />
                <button onClick={() => setImagens((a) => a.filter((_, j) => j !== i))} aria-label="Remover">
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="linha">
          <div className="seg">
            {[
              ["auto", "Automático"],
              ["ti", "TI / Dados"],
              ["admin", "Administrativo"],
            ].map(([v, r]) => (
              <button key={v} className={area === v ? "on" : ""} onClick={() => setArea(v)}>
                {r}
              </button>
            ))}
          </div>
          <div className="acoes">
            <button className="btn btn-sec" onClick={limpar} disabled={carregando}>
              Limpar
            </button>
            <button className="btn btn-pri" onClick={gerar} disabled={carregando || (!texto.trim() && !imagens.length)}>
              {carregando ? "Analisando…" : "Gerar candidatura"}
            </button>
          </div>
        </div>

        {pedirSenha && (
          <div className="senha">
            <input
              type="password"
              placeholder="Senha de acesso"
              value={senha}
              onChange={(e) => {
                setSenha(e.target.value);
                salvarLocal("cr_senha", e.target.value);
              }}
            />
          </div>
        )}
        {erro && <p className="erro">{erro}</p>}
      </section>

      {carregando && (
        <section className="card carregando">
          <div className="spinner" />
          <p>Lendo a vaga, escolhendo o currículo e escrevendo a mensagem…</p>
        </section>
      )}

      {res && (
        <>
          <section className="card">
            <div className="resumo-topo">
              <div>
                <span className={`tag ${res.area}`}>{res.area === "ti" ? "TI / Dados" : "Administrativo"}</span>
                <h2>{res.cargo}</h2>
                <p className="sub">
                  {[res.empresa, res.local].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className={`compat ${corCompat(res.compatibilidade)}`}>
                <strong>{res.compatibilidade}%</strong>
                <span>compatível</span>
              </div>
            </div>
            <p>{res.resumo_vaga}</p>

            <div className="grade">
              <div>
                <h3>✅ Pontos fortes</h3>
                <ul>{res.pontos_fortes.map((p, i) => <li key={i}>{p}</li>)}</ul>
              </div>
              <div>
                <h3>⚠️ Lacunas</h3>
                {res.lacunas.length ? (
                  <ul>{res.lacunas.map((p, i) => <li key={i}>{p}</li>)}</ul>
                ) : (
                  <p className="sub">Nenhuma lacuna importante.</p>
                )}
              </div>
            </div>

            <div className="envio">
              <div>
                <h3>📨 Como se candidatar</h3>
                <p>
                  {[
                    c?.recrutador && <strong key="r">{c.recrutador}</strong>,
                    c?.whatsapp && <span key="w">WhatsApp {c.whatsapp}</span>,
                    c?.email && <span key="e">{c.email}</span>,
                    c?.link && (
                      <a key="l" href={c.link} target="_blank" rel="noreferrer">link da vaga</a>
                    ),
                  ]
                    .filter(Boolean)
                    .reduce((acc, el, i) => (i ? [...acc, " · ", el] : [el]), [])}
                  {!c?.whatsapp && !c?.email && !c?.link && "Contato não informado na vaga."}
                </p>
              </div>
              <a className="btn btn-pri" href={res.curriculo.arquivo} download>
                ⬇ Currículo {res.curriculo.nome}
              </a>
            </div>
          </section>

          <section className="card">
            <div className="card-topo">
              <h3>💬 Mensagem para WhatsApp</h3>
              <div className="acoes">
                <BotaoCopiar texto={res.mensagem_whatsapp} />
                <a className="btn btn-whats" href={linkWhats} target="_blank" rel="noreferrer">
                  Abrir no WhatsApp
                </a>
              </div>
            </div>
            <pre className="texto">{res.mensagem_whatsapp}</pre>
          </section>

          <section className="card">
            <div className="card-topo">
              <h3>✉️ E-mail</h3>
              <div className="acoes">
                <BotaoCopiar texto={res.email_assunto} rotulo="Copiar assunto" />
                <BotaoCopiar texto={res.email_corpo} rotulo="Copiar texto" />
                <a className="btn btn-pri" href={linkEmail}>
                  Abrir no e-mail
                </a>
              </div>
            </div>
            <p className="assunto">
              <span>Assunto:</span> {res.email_assunto}
            </p>
            <pre className="texto">{res.email_corpo}</pre>
          </section>

          {res.dicas?.length > 0 && (
            <section className="card">
              <h3>💡 Antes de enviar</h3>
              <ul>{res.dicas.map((d, i) => <li key={i}>{d}</li>)}</ul>
              <p className="uso">
                {res.uso.modelo} · {res.uso.tokens_entrada.toLocaleString("pt-BR")} tokens de entrada ·{" "}
                {res.uso.tokens_saida.toLocaleString("pt-BR")} de saída
              </p>
            </section>
          )}
        </>
      )}

      {historico.length > 0 && (
        <section className="card">
          <div className="card-topo">
            <h3>🕘 Últimas vagas</h3>
            <button
              className="btn btn-sec"
              onClick={() => {
                setHistorico([]);
                salvarLocal("cr_historico", []);
              }}
            >
              Limpar histórico
            </button>
          </div>
          <ul className="historico">
            {historico.map((h, i) => (
              <li key={i} onClick={() => { setRes(h); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                <span className={`tag ${h.area}`}>{h.area === "ti" ? "TI" : "ADM"}</span>
                <span className="h-cargo">{h.cargo}</span>
                <span className="sub">{h.empresa}</span>
                <span className="h-data">{new Date(h.quando).toLocaleDateString("pt-BR")}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="rodape">Feito para Igor Cruz · revise sempre antes de enviar</footer>
    </main>
  );
}
