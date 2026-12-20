import type { Metadata } from "next";
import { Fredoka, Inter, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
// LearningPanda's app screens (sign-in, dashboard) use Fredoka for headings and buttons.
const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], weight: ["500", "600", "700"] });
const devanagari = Noto_Sans_Devanagari({ variable: "--font-devanagari", subsets: ["devanagari"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "Panda Teacher Companion",
  description: "Teaching kits for CBSE Class 10 and 12 topics in English and Hindi, grounded in the NCERT textbooks.",
};

/**
 * Applies the teacher's saved light/dark choice before the first paint, so the page never flashes the
 * wrong theme. With no saved choice, the device setting (prefers-color-scheme) decides.
 */
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("ptc-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${fredoka.variable} ${devanagari.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
