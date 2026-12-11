import type { Metadata, Viewport } from "next";
import "./globals.css";
import { BUSINESS_NAME } from "../lib/brand";

export const metadata: Metadata = {
  title: BUSINESS_NAME,
  description: `${BUSINESS_NAME} parent portal and coach dashboard`,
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
