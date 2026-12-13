"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Preguntar" },
  { href: "/resultados", label: "Evaluación" },
] as const;

const base = "inline-flex min-h-11 items-center underline-offset-8 decoration-2 hover:underline";

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Secciones" className="flex gap-5 sm:gap-7">
      {LINKS.map(({ href, label }) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={`${base} aria-[current=page]:font-semibold aria-[current=page]:underline`}>
          {label}
        </Link>
      ))}
      <a href="https://portafolio-dbarros.vercel.app" className={`${base} text-muted`}>
        Portafolio
      </a>
    </nav>
  );
}
