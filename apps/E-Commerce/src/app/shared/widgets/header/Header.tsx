"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import BrandLogo from "@/components/brand/BrandLogo";
import HeaderUser from "./HeaderUser";
import { navItems, type NavItemsTypes } from "@/config/constants";

export default function Header() {
  const pathname = usePathname();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => setIsMounted(true), []);

  return (
    <header className="relative z-30 w-full border-b border-white/10 bg-[#070b14]/95 shadow-[0_8px_30px_rgba(0,0,0,0.25)] backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-[1320px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
        <BrandLogo compact />

        <nav aria-label="Main navigation" className="hidden min-w-0 flex-1 items-center justify-center gap-1 overflow-x-auto md:flex">
          {navItems.map((item: NavItemsTypes) => {
            const isActive =
              isMounted &&
              (item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname?.startsWith(`${item.href}/`));

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`nav-underline relative shrink-0 px-3 py-2 text-xs font-semibold transition hover:text-white ${
                  isActive ? "text-white" : "text-slate-400"
                }`}
              >
                {item.title}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto">
          <HeaderUser />
        </div>
      </div>
    </header>
  );
}
