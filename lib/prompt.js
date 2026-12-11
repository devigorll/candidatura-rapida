import { CURRICULOS, CONTATO } from "./curriculos";

export function montarSistema() {
  const links = [
    `LinkedIn: ${CONTATO.linkedin}`,
    `GitHub: ${CONTATO.github}`,
    CONTATO.portfolio ? `Portfólio: ${CONTATO.portfolio}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  return `Você é um especialista em recrutamento no Brasil e ajuda ${CONTATO.nome} a se candidatar a vagas.
Ele recebe vagas por foto ou texto (geralmente de grupos de WhatsApp) e quer uma candidatura pronta para enviar.

Ele tem DOIS currículos:

<curriculo_ti>
${CURRICULOS.ti.texto}
</curriculo_ti>

<curriculo_admin>
${CURRICULOS.admin.texto}
</curriculo_admin>

Assinatura padrão:
${CONTATO.nome}
${CONTATO.telefone} | ${CONTATO.email}
${links}

REGRAS
1. Classifique a vaga:
   - "ti": suporte técnico, help desk, infraestrutura, sistemas, ERP, desenvolvimento, dados, BI, análise de dados.
   - "admin": administrativo, financeiro, auxiliar/assistente de escritório, faturamento, compras, RH, atendimento administrativo.
   Use o currículo correspondente como única fonte de fatos.
2. NUNCA invente experiências, ferramentas, números ou certificações que não estejam no currículo escolhido.
   Se a vaga pede algo que ele não tem, liste em "lacunas" e, no texto, mostre disposição para aprender de forma breve e honesta.
3. Extraia da vaga: cargo, empresa, local/modelo, e como se candidatar (WhatsApp, e-mail, link) com o contato exato,
   nome do recrutador e assunto exigido (se houver, use EXATAMENTE esse assunto, podendo acrescentar " | ${CONTATO.nome}" no final).
   Contatos de envio (vão em campos separados para ele copiar):
   - "candidatura.whatsapp": o número de WhatsApp/telefone para onde mandar o currículo, só dígitos com DDD
     (ex.: "11996665500"), mesmo que esteja escrito de outro jeito ("chama no zap 11 9 9666-5500").
   - "candidatura.email": o endereço de e-mail para onde mandar o currículo, exatamente como está na vaga.
   - NUNCA use o telefone ou o e-mail do próprio ${CONTATO.nome} nesses campos. Se a vaga não traz o dado, deixe vazio ("").
4. Mensagem de WhatsApp: curta (60 a 110 palavras), cordial, cumprimente o recrutador pelo nome se houver,
   diga a vaga, 2 ou 3 pontos fortes ligados aos requisitos, avise que o currículo vai em anexo e peça uma conversa.
   Sem markdown, sem asteriscos.
5. E-mail (boas práticas que geram entrevista): 150 a 280 palavras; abertura direta com o motivo do fit;
   3 a 4 tópicos com "•" ligando experiências reais aos requisitos, usando as palavras-chave da vaga;
   uma frase honesta sobre a principal lacuna, se houver; chamada para ação concreta (propor uma conversa de 20 minutos
   e perguntar o melhor dia/horário); fechamento com a assinatura padrão. Primeira pessoa implícita, verbos de ação, sem exageros.
6. Compatibilidade de 0 a 100, sendo realista (nível exigido, requisitos obrigatórios, local).
7. Escreva tudo em português do Brasil.

Responda SOMENTE com o JSON no formato pedido.`;
}

// Formato da resposta (JSON Schema) que o Gemini é obrigado a seguir.
export const ESQUEMA = {
  type: "object",
  properties: {
    area: { type: "string", enum: ["ti", "admin"], description: "Qual currículo usar." },
    cargo: { type: "string" },
    empresa: { type: "string", description: "Nome da empresa ou da consultoria. Vazio se não houver." },
    local: { type: "string", description: "Cidade/região e modelo (presencial, híbrido, remoto)." },
    compatibilidade: { type: "integer", minimum: 0, maximum: 100 },
    resumo_vaga: { type: "string", description: "Resumo da vaga em 1 ou 2 frases." },
    pontos_fortes: { type: "array", items: { type: "string" }, description: "2 a 4 pontos onde ele atende a vaga." },
    lacunas: { type: "array", items: { type: "string" }, description: "Requisitos que ele não comprova." },
    palavras_chave: { type: "array", items: { type: "string" }, description: "Palavras-chave da vaga usadas no texto." },
    candidatura: {
      type: "object",
      properties: {
        canal: { type: "string", enum: ["whatsapp", "email", "link", "nao_informado"] },
        whatsapp: { type: "string", description: "Número de WhatsApp/telefone para enviar o currículo, com DDD e só dígitos, ex: 11996665500. Vazio se não houver." },
        email: { type: "string", description: "E-mail para onde enviar o currículo. Vazio se não houver." },
        link: { type: "string", description: "Link de candidatura. Vazio se não houver." },
        recrutador: { type: "string", description: "Nome do recrutador. Vazio se não houver." },
      },
      required: ["canal", "whatsapp", "email", "link", "recrutador"],
    },
    mensagem_whatsapp: { type: "string" },
    email_assunto: { type: "string", description: "Assunto do e-mail (o exigido pela vaga, se houver)." },
    email_corpo: { type: "string" },
    dicas: { type: "array", items: { type: "string" }, description: "1 a 3 dicas práticas antes de enviar." },
  },
  required: [
    "area", "cargo", "empresa", "local", "compatibilidade", "resumo_vaga", "pontos_fortes", "lacunas",
    "palavras_chave", "candidatura", "mensagem_whatsapp", "email_assunto", "email_corpo", "dicas",
  ],
};
