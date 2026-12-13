import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Semi_Condensed, Red_Hat_Mono } from "next/font/google";
import { MapProvider } from "@/components/map-state";
import { Nav } from "@/components/Nav";
import { SchemaMap } from "@/components/SchemaMap";
import { schemaTables } from "@/lib/agent";
import "./globals.css";

const barlow = Barlow({ variable: "--font-barlow", subsets: ["latin"], weight: ["400", "500", "600"] });
const barlowSemi = Barlow_Semi_Condensed({ variable: "--font-barlow-semi", subsets: ["latin"], weight: ["600"] });
const redHatMono = Red_Hat_Mono({ variable: "--font-red-hat-mono", subsets: ["latin"], weight: ["400", "600"] });

export const metadata: Metadata = {
  title: "Agente SQL · Ventas de ejemplo",
  description: "Preguntas en español convertidas a SQL sobre una base de ventas ficticia, con evaluación medible.",
};

export const viewport: Viewport = { themeColor: "#e4ebe7" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${barlow.variable} ${barlowSemi.variable} ${redHatMono.variable} antialiased`}>
      <body>
        <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-10 focus:rounded-lg focus:bg-sheet focus:px-4 focus:py-3">
          Ir al contenido
        </a>
        <MapProvider>
          <div className="shell">
            <div className="min-w-0 px-4 pb-12 sm:px-8 lg:px-10 xl:px-14">
              <div className="mx-auto max-w-[66rem]">
                <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 py-4 lg:py-6">
                  <p className="font-display text-xl font-semibold">Agente SQL</p>
                  <Nav />
                </header>
                <main id="contenido" className="space-y-10 pt-4 lg:pt-6">
                  {children}
                </main>
              </div>
            </div>
            <aside id="mapa" aria-label="Mapa de la base" className="scroll-thin bg-field px-4 py-8 text-white sm:px-8 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto">
              <div className="mx-auto h-full max-w-[34rem]">
                <SchemaMap tables={schemaTables()} />
              </div>
            </aside>
          </div>
        </MapProvider>
      </body>
    </html>
  );
}
