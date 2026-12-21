import type { Metadata, Viewport } from "next";
import { Nunito, Poppins, Space_Mono } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "SegarLokal.id — Admin Panel",
  description:
    "Panel administrasi operasional SegarLokal.id untuk penjualan, persediaan, manajemen stok, pelanggan, dan laporan.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SegarLokal Admin",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#2E7D32",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${poppins.variable} ${nunito.variable} ${spaceMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F7FAF7] text-[#18261B] font-sans overflow-x-hidden selection:bg-[#2E7D32]/15 selection:text-[#2E7D32]">
        {children}
      </body>
    </html>
  );
}
