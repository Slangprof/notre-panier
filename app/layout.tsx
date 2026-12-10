import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mon panier",
  description: "Planification privée et partagée des repas et de l’épicerie.",
  icons: {
    icon: "/mon-panier-icon-32.png",
    shortcut: "/mon-panier-icon-192.png",
    apple: "/mon-panier-icon-180.png",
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
