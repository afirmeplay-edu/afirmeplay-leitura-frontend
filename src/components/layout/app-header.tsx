"use client";

import Image from "next/image";
import Link from "next/link";
import { MapPin, Menu, X } from "lucide-react";
import { SYSTEM_HOME, type AppSystem } from "@/config/routes";
import { useCityLabel } from "@/hooks/use-city-label";
import { SystemSwitcher } from "@/components/layout/system-switcher";
import { Button } from "@/components/ui/button";

interface AppHeaderProps {
  system: AppSystem;
  isMobile: boolean;
  isMenuOpen: boolean;
  onToggleMenu: () => void;
}

export function AppHeader({ system, isMobile, isMenuOpen, onToggleMenu }: AppHeaderProps) {
  const cityLabel = useCityLabel();

  return (
    <header className="sticky top-0 z-[60] flex h-[calc(4rem+env(safe-area-inset-top,0px))] shrink-0 items-center gap-2 border-b bg-background/85 px-3 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md sm:gap-4 sm:px-4 md:h-14 md:px-6">
      {isMobile ? (
        <>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 shrink-0"
            aria-label={isMenuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={isMenuOpen}
            onClick={onToggleMenu}
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
          <Link
            href={SYSTEM_HOME[system]}
            className="flex shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Ir para o painel geral"
          >
            <Image
              src="/logo-afirme-alfa.png"
              alt="Afirme Alfabetização"
              width={921}
              height={432}
              className="h-9 w-auto max-w-[120px] object-contain"
              unoptimized
              priority
            />
          </Link>
          <div className="min-w-0 flex-1">
            <SystemSwitcher active={system} />
          </div>
        </>
      ) : (
        <div className="flex min-w-0 flex-1 items-center justify-end">
          <span className="inline-flex max-w-full items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" style={{ color: "var(--system-text)" }} />
            <span className="truncate">{cityLabel}</span>
          </span>
        </div>
      )}

      {isMobile ? (
        <span className="hidden max-w-[96px] truncate text-xs text-muted-foreground min-[420px]:inline">
          {cityLabel}
        </span>
      ) : null}
    </header>
  );
}
