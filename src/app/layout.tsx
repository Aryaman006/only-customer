import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { Providers } from "./providers";
import { PwaRegister } from "@/components/PwaRegister";

export const metadata: Metadata = {
  title: "Only — Send & track parcels",
  description:
    "Send parcels, track deliveries in real time, and manage your orders — all from your phone.",
  applicationName: "Only",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Only" },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.png", apple: "/icon-192.png" },
  openGraph: {
    title: "Only — Send & track parcels",
    description:
      "Send parcels, track deliveries in real time, and manage your orders — all from your phone.",
    images: ["/opengraph.jpg"],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Only — Send & track parcels",
    description:
      "Send parcels, track deliveries in real time, and manage your orders — all from your phone.",
    images: ["/opengraph.jpg"],
  },
  other: { "mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0ea5a5",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Sora:wght@600;700;800&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://api.mapbox.com/mapbox-gl-js/v3.24.0/mapbox-gl.css"
        />
      </head>
      <body>
        <Providers>{children}</Providers>
        <Toaster position="top-center" richColors />
        <PwaRegister />
      </body>
    </html>
  );
}
