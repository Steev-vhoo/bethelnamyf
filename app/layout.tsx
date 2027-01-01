import type { Metadata } from "next";
import { Montserrat, Open_Sans } from "next/font/google";
import { Visits } from "@/components/visits";
import "./globals.css";

const display = Montserrat({ subsets: ["latin", "latin-ext"], weight: "800", variable: "--display" });
const body = Open_Sans({ subsets: ["latin", "latin-ext"], variable: "--body" });

export const metadata: Metadata = {
  title: { default: "Bethel MYF", template: "%s | Bethel MYF" },
  description: "Bethel Methodist Youth Fellowship, New Aplaku Circuit, The Methodist Church Ghana.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-GB" className={`${display.variable} ${body.variable}`}><body>{children}<Visits /></body></html>;
}
