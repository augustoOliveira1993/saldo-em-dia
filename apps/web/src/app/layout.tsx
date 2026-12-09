import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Saldo em Dia",
    template: "%s · Saldo em Dia",
  },
  description: "Planejamento financeiro mensal com receitas, contas e saldo claro.",
  applicationName: "Saldo em Dia",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#153a34",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
