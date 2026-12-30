"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, ClipboardCheck, type LucideIcon } from "lucide-react";
import { APP_SYSTEMS, SYSTEM_HOME, SYSTEM_LABEL, type AppSystem } from "@/config/routes";
import { confirmNavigation } from "@/lib/navigation-guard";
import { cn } from "@/lib/utils";

const SYSTEM_ICON: Record<AppSystem, LucideIcon> = {
  leitura: BookOpen,
  ica: ClipboardCheck,
};

const SYSTEM_HINT: Record<AppSystem, string> = {
  leitura: "Leitura — fluência leitora (Alt+1)",
  ica: "Sistema ICA — Índice Criança Alfabetizada (Alt+2)",
};

interface SystemSwitcherProps {
  active: AppSystem;
  compact?: boolean;
  variant?: "header" | "sidebar";
  collapsed?: boolean;
}

export function SystemSwitcher({
  active,
  compact = false,
  variant = "header",
  collapsed = false,
}: SystemSwitcherProps) {
  const router = useRouter();
  const tabRefs = useRef<Record<AppSystem, HTMLButtonElement | null>>({ leitura: null, ica: null });
  const activeIndex = APP_SYSTEMS.indexOf(active);
  const sidebar = variant === "sidebar";

  function go(system: AppSystem) {
    if (system === active || !confirmNavigation()) return;
    router.push(SYSTEM_HOME[system]);
  }

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const index = event.code === "Digit1" ? 0 : event.code === "Digit2" ? 1 : -1;
      if (index < 0) return;
      event.preventDefault();
      const target = APP_SYSTEMS[index];
      if (target !== active && confirmNavigation()) router.push(SYSTEM_HOME[target]);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, router]);

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = APP_SYSTEMS.length - 1;
    let next = -1;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    if (next < 0) return;
    event.preventDefault();
    const target = APP_SYSTEMS[next];
    tabRefs.current[target]?.focus();
    go(target);
  }

  return (
    <div className={cn(sidebar && !collapsed && "space-y-1.5")}>
      {sidebar && !collapsed ? (
        <p className="px-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sidebar-category-text)]">
          Troca de contexto
        </p>
      ) : null}
      <div
        role="tablist"
        aria-label="Troca de contexto"
        className={cn(
          "relative grid rounded-2xl border p-1",
          collapsed && sidebar ? "grid-cols-1 gap-1" : "grid-cols-2",
          sidebar
            ? "border-[var(--sidebar-border)] bg-[var(--sidebar-user-card-bg,rgba(255,255,255,0.7))] shadow-sm"
            : "rounded-full bg-muted/60"
        )}
      >
        {!collapsed || !sidebar ? (
          <span
            aria-hidden
            className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-xl shadow-sm transition-transform duration-200 ease-out"
            style={{
              background: "var(--system-gradient)",
              borderRadius: sidebar ? "0.75rem" : "9999px",
              transform: `translateX(${activeIndex * 100}%)`,
            }}
          />
        ) : null}
        {APP_SYSTEMS.map((system, index) => {
          const Icon = SYSTEM_ICON[system];
          const selected = system === active;
          return (
            <button
              key={system}
              ref={(node) => {
                tabRefs.current[system] = node;
              }}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              title={SYSTEM_HINT[system]}
              onClick={() => go(system)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
              className={cn(
                "relative z-10 flex items-center justify-center gap-2 font-semibold transition-colors duration-200",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                sidebar ? "min-h-11 rounded-xl text-sm" : "min-h-10 rounded-full text-sm",
                compact && !sidebar ? "px-3" : "px-3",
                collapsed && sidebar && "min-h-10 px-0",
                selected
                  ? collapsed && sidebar
                    ? "text-white"
                    : "text-white"
                  : "text-muted-foreground hover:text-foreground"
              )}
              style={
                collapsed && sidebar && selected
                  ? { background: "var(--system-gradient)" }
                  : undefined
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              <span className={cn((compact && !sidebar) || (collapsed && sidebar) ? "sr-only" : null)}>
                {SYSTEM_LABEL[system]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
