import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0a0a0a",
};

// TODO: Replace https://cutroom.example with the real production domain before publishing.
const metadataBase = new URL("https://cutroom.example");

export const metadata: Metadata = {
  metadataBase,
  title: {
    template: "%s | Cutroom",
    default: "Cutroom — Free video editor in your browser",
  },
  description:
    "Edit video in the browser — keyframes, blend modes, captions, silence removal and 4K export. 100% free, no watermark, no signup. Your footage never leaves your device.",
  applicationName: "Cutroom",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Cutroom",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Cutroom — Free video editor in your browser",
    description:
      "Edit video in the browser — keyframes, blend modes, captions, silence removal and 4K export. 100% free, no watermark, no signup.",
    type: "website",
    url: "/",
    images: [
      {
        url: "/icon-512.png",
        width: 512,
        height: 512,
        alt: "Cutroom",
      },
    ],
    siteName: "Cutroom",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "Cutroom — Free video editor in your browser",
    description:
      "Edit video in the browser — keyframes, blend modes, captions, silence removal and 4K export. 100% free, no watermark, no signup.",
    images: ["/icon-512.png"],
    creator: "@cutroom",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
