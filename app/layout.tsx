import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rubicon Systems | Fund Analysis",
  description: "ETF and mutual fund analysis with AI-powered insights.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased">{children}</body>
    </html>
  );
}
