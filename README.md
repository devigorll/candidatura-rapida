# Candidatura Rápida

Página que lê uma vaga (texto ou foto do grupo de WhatsApp), escolhe o currículo certo
(**TI / Dados** ou **Administrativo**) e devolve:

- resumo da vaga, nota de compatibilidade, pontos fortes e lacunas
- mensagem pronta para WhatsApp (com botão que já abre a conversa)
- e-mail com assunto e corpo (com botão que abre o seu app de e-mail)
- o PDF do currículo certo para baixar e anexar

Feito com Next.js + API do **Gemini (plano gratuito)**. Hospedagem gratuita no Vercel. Custo total: R$ 0.

---

## 1. Rodar no seu computador (opcional)

Precisa do Node.js 20 ou mais novo.

```bash
npm install
copy .env.example .env.local   # no Windows (no Mac/Linux: cp)
# abra .env.local e cole sua chave em GEMINI_API_KEY
npm run dev
```

Abra http://localhost:3000

## 2. Criar a chave do Gemini (grátis)

1. Acesse https://aistudio.google.com e entre com sua conta Google.
2. Clique em **Get API key** → **Create API key**.
3. Copie a chave (começa com `AIza`). Não precisa cadastrar cartão.

## 3. Subir no GitHub

```bash
git init
git add .
git commit -m "Candidatura Rápida"
git branch -M main
git remote add origin https://github.com/devigorll/candidatura-rapida.git
git push -u origin main
```

(Crie o repositório vazio `candidatura-rapida` no GitHub antes. O arquivo `.env.local` **não** sobe, ele está no `.gitignore`.)

## 4. Publicar no Vercel

1. Em https://vercel.com, clique em **Add New → Project** e importe o repositório.
2. Antes de clicar em Deploy, abra **Environment Variables** e cadastre:
   - `GEMINI_API_KEY` = sua chave do AI Studio
   - `GEMINI_MODEL` = `gemini-3.8-flash`
   - `APP_PASSWORD` = uma senha que você inventa (assim só você usa a página e a sua cota grátis)
   - `GEMINI_MODELOS_RESERVA` (opcional) = modelos usados se o principal estiver sobrecarregado,
     separados por vírgula. Padrão: `gemini-3.6-flash,gemini-3.5-flash-lite`
3. Clique em **Deploy**. Na primeira vez, a página abre a tela de **login**: digite a senha uma vez e o
   aparelho fica conectado por 90 dias (cookie seguro). O botão de sair fica no canto de cima.
   Trocar a `APP_PASSWORD` no Vercel desconecta todos os aparelhos.

> O repositório pode ser **privado**: o Vercel continua tendo acesso pelo app do GitHub que você autorizou.

## Como usar

1. Copie o texto da vaga no WhatsApp e cole no campo, **ou** salve a foto e arraste para a página
   (também dá para copiar a imagem e colar com Ctrl+V).
2. Deixe em **Automático** (a IA escolhe o currículo) ou force **TI / Dados** ou **Administrativo**.
3. Clique em **Gerar candidatura**, revise o texto e use os botões para copiar, abrir no WhatsApp ou no e-mail.
   O **número** do WhatsApp, o **e-mail de destino** e o **assunto** aparecem em campos separados, cada um
   com seu botão de copiar ("não encontrado na vaga" quando a vaga não traz o dado).
4. Baixe o PDF do currículo indicado e anexe.

> Revise sempre antes de enviar. A IA foi instruída a não inventar experiências, mas a última palavra é sua.

## Atualizar os currículos

- Troque os PDFs em `public/curriculos/` (mantenha os mesmos nomes).
- Cole o texto novo de cada currículo em `lib/curriculos.js` — é desse texto que a IA tira os fatos.
- Para mudar o tom ou as regras das mensagens, edite `lib/prompt.js`.

## Custo e limites

- **Custo: zero.** O plano gratuito do Gemini não pede cartão e não expira.
- **Limite:** o plano grátis aceita poucos pedidos por minuto e por dia (os números exatos aparecem em
  https://aistudio.google.com, em *Rate limit*). Para analisar vagas uma de cada vez, sobra.
  Se aparecer "limite atingido", espere um minuto ou troque `GEMINI_MODEL` para `gemini-3.5-flash-lite`.
- **Gemini sobrecarregado (erro 503 "high demand"):** é instabilidade do Google, não da página. A página já
  tenta de novo sozinha e, se continuar, usa um modelo reserva. Se mesmo assim falhar, espere alguns minutos.
- **Privacidade:** no plano gratuito o Google pode usar o que você envia (vaga + currículo) para melhorar os produtos dele.
- Cada vaga usa uns 5 a 7 mil tokens; o consumo de cada análise aparece no fim da página.
