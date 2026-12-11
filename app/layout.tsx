import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Swim Sparks",
  description: "Swim Sparks parent portal and coach dashboard",
};

export const viewport: Viewport = {
  themeColor: "#0E9AA7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
