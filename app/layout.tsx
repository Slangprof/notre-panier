import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Notre Panier",
  description: "Planification privée et partagée des repas et de l’épicerie.",
  icons: {
    icon: "/cart-icon-32.png",
    shortcut: "/cart-icon-192.png",
    apple: "/cart-icon-180.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="antialiased">{children}</body>
    </html>
  );
}
