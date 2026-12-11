"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AlternarTema from "./componentes/AlternarTema";
import { Logo, Simbolo } from "./componentes/Marca";
import {
  Alerta, Check, Copiar, Dica, Download, Email, Envio, Externo, Fechar, Imagem, Mensagem, Relogio, Sair,
} from "./componentes/Icones";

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

function BotaoCopiar({ texto, rotulo = "Copiar", desativado = false }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      className="btn btn-sec"
      disabled={desativado || !texto}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setOk(true);
          setTimeout(() => setOk(false), 1500);
        } catch {}
      }}
    >
      {ok ? <Check tamanho={15} /> : <Copiar tamanho={15} />}
      {ok ? "Copiado" : rotulo}
    </button>
  );
}

// "11996665500" -> "(11) 99666-5500". Se não reconhecer o formato, devolve como veio.
function formatarTelefone(numero = "") {
  const d = String(numero).replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return String(numero).trim();
}

// Uma linha com rótulo, valor e botão de copiar. Mostra "não encontrado" quando a vaga não traz o dado.
function CampoContato({ rotulo, valor }) {
  return (
    <div className="contato">
      <span className="contato-rotulo">{rotulo}</span>
      <span className={`contato-valor ${valor ? "" : "vazio"}`}>{valor || "não encontrado na vaga"}</span>
      <BotaoCopiar texto={valor} />
    </div>
  );
}

function saudacaoDoMomento(d = new Date()) {
  const h = d.getHours();
  if (h >= 5 && h < 12) return "Bom dia";
  if (h >= 12 && h < 18) return "Boa tarde";
  return "Boa noite";
}

const ROTULO_COMPAT = { alta: "alta", media: "média", baixa: "baixa" };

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
  const [arrastando, setArrastando] = useState(false);
  const [boasVindas, setBoasVindas] = useState(null);
  const inputArquivo = useRef(null);

  useEffect(() => {
    setHistorico(lerLocal("cr_historico", []));
    // A senha agora fica num login com cookie; apaga a cópia antiga salva no navegador.
    try { localStorage.removeItem("cr_senha"); } catch {}
    // Calculado no navegador para usar o horário local do Igor.
    const agora = new Date();
    setBoasVindas({
      saudacao: saudacaoDoMomento(agora),
      data: agora.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }),
    });
  }, []);

  const indicadores = useMemo(() => {
    if (!historico.length) return null;
    const semanaAtras = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const daSemana = historico.filter((h) => new Date(h.quando).getTime() >= semanaAtras).length;
    const notas = historico.map((h) => Number(h.compatibilidade)).filter((n) => Number.isFinite(n));
    const media = notas.length ? Math.round(notas.reduce((a, b) => a + b, 0) / notas.length) : null;
    return { total: historico.length, daSemana, media };
  }, [historico]);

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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          texto,
          forcarArea: area,
          imagens: imagens.map(({ tipo, base64 }) => ({ tipo, base64 })),
        }),
      });
      const dados = await r.json().catch(() => ({}));
      if (r.status === 401) {
        window.location.href = "/login";
        return;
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

  async function sair() {
    try { await fetch("/api/sair", { method: "POST" }); } catch {}
    window.location.href = "/login";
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
      <nav className="barra">
        <Logo />
        <div className="barra-acoes">
          <AlternarTema />
          <button className="btn-icone" onClick={sair} aria-label="Sair" title="Sair">
            <Sair tamanho={17} />
          </button>
        </div>
      </nav>

      <header className={`boas-vindas ${boasVindas ? "pronto" : ""}`}>
        <p className="data">{boasVindas?.data || " "}</p>
        <h1>{boasVindas ? `${boasVindas.saudacao}, Igor.` : "Olá, Igor."}</h1>
        <p className="sub">
          {historico.length ? "Bem-vindo de volta. Qual é a candidatura de hoje?" : "Vamos acompanhar suas oportunidades? Cole a primeira vaga abaixo."}
        </p>
      </header>

      {indicadores && (
        <section className="progresso" aria-label="Seu progresso">
          <p className="progresso-titulo">Seu progresso em um só lugar</p>
          <div className="indicadores">
            <div className="indicador">
              <strong>{indicadores.total}</strong>
              <span>{indicadores.total === 1 ? "vaga analisada" : "vagas analisadas"}</span>
            </div>
            <div className="indicador">
              <strong>{indicadores.daSemana}</strong>
              <span>nos últimos 7 dias</span>
            </div>
            <div className="indicador">
              <strong>{indicadores.media !== null ? `${indicadores.media}%` : "—"}</strong>
              <span>compatibilidade média</span>
            </div>
          </div>
        </section>
      )}

      <section className="card">
        <label className="rotulo" htmlFor="vaga">Descrição da vaga</label>
        <textarea
          id="vaga"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Cole aqui o texto da vaga (do WhatsApp, LinkedIn, Instagram...)"
          rows={7}
        />

        <div
          className={`drop ${arrastando ? "ativo" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => inputArquivo.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputArquivo.current?.click();
            }
          }}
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
          <Imagem />
          <span>Arraste a foto da vaga, clique para escolher ou cole com <kbd>Ctrl</kbd>+<kbd>V</kbd></span>
        </div>

        {imagens.length > 0 && (
          <div className="miniaturas">
            {imagens.map((img, i) => (
              <div key={i} className="mini">
                <img src={img.preview} alt={img.nome} />
                <button onClick={() => setImagens((a) => a.filter((_, j) => j !== i))} aria-label="Remover">
                  <Fechar tamanho={12} strokeWidth="2.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="linha">
          <div className="seg" role="group" aria-label="Currículo">
            {[
              ["auto", "Automático"],
              ["ti", "TI / Dados"],
              ["admin", "Administrativo"],
            ].map(([v, r]) => (
              <button key={v} className={area === v ? "on" : ""} aria-pressed={area === v} onClick={() => setArea(v)}>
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

        {erro && (
          <p className="erro" role="alert">
            <Alerta tamanho={16} />
            <span>{erro}</span>
          </p>
        )}
      </section>

      {carregando && (
        <section className="card carregando" aria-live="polite">
          <div className="spinner" />
          <p>Lendo a vaga e escolhendo o melhor currículo para você…</p>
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
                <span>com o seu perfil · {ROTULO_COMPAT[corCompat(res.compatibilidade)]}</span>
                <div className="medidor" aria-hidden="true">
                  <i style={{ width: `${Math.max(0, Math.min(100, Number(res.compatibilidade) || 0))}%` }} />
                </div>
              </div>
            </div>
            <p>{res.resumo_vaga}</p>

            <div className="grade">
              <div>
                <h3><Check tamanho={16} /> Onde você se destaca</h3>
                <ul>{res.pontos_fortes.map((p, i) => <li key={i}>{p}</li>)}</ul>
              </div>
              <div>
                <h3><Alerta tamanho={16} /> Pontos de atenção</h3>
                {res.lacunas.length ? (
                  <ul>{res.lacunas.map((p, i) => <li key={i}>{p}</li>)}</ul>
                ) : (
                  <p className="sub">Nenhuma lacuna importante.</p>
                )}
              </div>
            </div>

            <div className="envio">
              <div>
                <h3><Envio tamanho={16} /> Como se candidatar</h3>
                <p>
                  {[
                    c?.recrutador && <strong key="r">{c.recrutador}</strong>,
                    c?.whatsapp && <span key="w">WhatsApp {formatarTelefone(c.whatsapp)}</span>,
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
                <Download tamanho={15} /> Currículo {res.curriculo.nome}
              </a>
            </div>
          </section>

          <section className="card">
            <div className="card-topo">
              <h3><Mensagem tamanho={16} /> Mensagem para WhatsApp</h3>
              <div className="acoes">
                <BotaoCopiar texto={res.mensagem_whatsapp} />
                <a className="btn btn-whats" href={linkWhats} target="_blank" rel="noreferrer">
                  <Externo tamanho={15} /> Abrir no WhatsApp
                </a>
              </div>
            </div>
            <div className="contatos">
              <CampoContato rotulo="Número" valor={c?.whatsapp ? formatarTelefone(c.whatsapp) : ""} />
            </div>
            <pre className="texto">{res.mensagem_whatsapp}</pre>
          </section>

          <section className="card">
            <div className="card-topo">
              <h3><Email tamanho={16} /> E-mail</h3>
              <div className="acoes">
                <BotaoCopiar texto={res.email_corpo} rotulo="Copiar texto" />
                <a className="btn btn-pri" href={linkEmail}>
                  <Externo tamanho={15} /> Abrir no e-mail
                </a>
              </div>
            </div>
            <div className="contatos">
              <CampoContato rotulo="Para" valor={c?.email || ""} />
              <CampoContato rotulo="Assunto" valor={res.email_assunto} />
            </div>
            <pre className="texto">{res.email_corpo}</pre>
          </section>

          {res.dicas?.length > 0 && (
            <section className="card">
              <h3><Dica tamanho={16} /> Antes de você enviar</h3>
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
            <h3><Relogio tamanho={16} /> Suas últimas vagas</h3>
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
            {historico.map((h, i) => {
              const abrir = () => { setRes(h); window.scrollTo({ top: 0, behavior: "smooth" }); };
              return (
                <li
                  key={i}
                  tabIndex={0}
                  onClick={abrir}
                  onKeyDown={(e) => { if (e.key === "Enter") abrir(); }}
                >
                  <span className={`tag ${h.area}`}>{h.area === "ti" ? "TI" : "ADM"}</span>
                  <span className="h-cargo">{h.cargo}</span>
                  <span className="sub">{h.empresa}</span>
                  <span className="h-data">{new Date(h.quando).toLocaleDateString("pt-BR")}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <footer className="rodape">
        <Simbolo tamanho={14} titulo="" aria-hidden="true" />
        <span>Espaço pessoal de Igor Cruz · revise sempre antes de enviar</span>
      </footer>
    </main>
  );
}
