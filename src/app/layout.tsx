import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import { publicSiteUrl, siteInfo } from "@/config/site";
import { ServiceWorkerRegister } from "@/features/pwa/sw-register";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(publicSiteUrl()),
  title: {
    default: `${siteInfo.name} | ${siteInfo.tagline}`,
    template: `%s | ${siteInfo.name}`,
  },
  description: siteInfo.description,
  applicationName: siteInfo.name,
  openGraph: {
    type: "website",
    locale: siteInfo.locale,
    siteName: siteInfo.name,
    title: `${siteInfo.name} | ${siteInfo.tagline}`,
    description: siteInfo.description,
  },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "Desenrola", statusBarStyle: "default" },
  icons: {
    // /favicon.ico vem de app/favicon.ico (convenção de arquivo do Next).
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#FF4D00",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${poppins.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}<ServiceWorkerRegister /></body>
    </html>
  );
}
