import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EV.AI Diagnostics",
  description: "Explore EV trouble codes, simulated telemetry and diagnostic history.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
