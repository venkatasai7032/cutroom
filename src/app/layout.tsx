import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cutroom: Edit your video online, free",
  description: "Edit your video online, free",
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
