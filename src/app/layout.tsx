import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "GENY GAME NIGHT | INGRESARIOS",
    template: "%s | GENY GAME NIGHT",
  },
  description:
    "Entrenamiento interactivo de toma de decisiones bajo incertidumbre con datos sintéticos para Zoom y web.",
  icons: {
    icon: "/icon.png",
    apple: "/icon512.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#101b17",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-dvh flex flex-col text-[#edf5ef]">{children}</body>
    </html>
  );
}
