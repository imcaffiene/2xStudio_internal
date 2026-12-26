import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--inter" });

export const metadata: Metadata = {
  title: { default: "2xStudio internal", template: "%s | 2xStudio internal" },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-IN" className={inter.variable}><body>{children}</body></html>;
}
