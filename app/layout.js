import "./globals.css";

export const metadata = {
  title: "Candidatura Rápida",
  description: "Analisa vagas e gera candidaturas personalizadas.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
