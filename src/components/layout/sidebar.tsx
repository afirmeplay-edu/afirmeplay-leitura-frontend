"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ChevronDown, ChevronLeft, LogOut, Pencil, Settings, X } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { getSidebarThemeStyles } from "@/constants/sidebarThemes";
import { isNavLinkActive, type NavCategory, type NavChildLink, type NavLink } from "@/config/navigation";
import { ROUTES, SYSTEM_HOME, type AppSystem } from "@/config/routes";
import { getInitials, getRoleLabel } from "@/lib/auth/roles";
import { confirmNavigation } from "@/lib/navigation-guard";
import { useAuthStore } from "@/stores/auth-store";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { SystemSwitcher } from "@/components/layout/system-switcher";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

function resolveChildHref(childHref: string, pathname: string, search: string) {
  const [path, query] = childHref.split("?");
  if (!query || path !== pathname) return childHref;

  const childParams = new URLSearchParams(query);
  const aba = childParams.get("aba");
  if (!aba) return childHref;

  const current = new URLSearchParams(search);
  current.set("aba", aba);
  const next = current.toString();
  return next ? `${path}?${next}` : path;
}

function isChildActive(pathname: string, search: string, child: NavChildLink) {
  return isNavLinkActive(pathname, search, child.href, {
    exactPath: child.exact || child.href.includes("?"),
  });
}

function isItemActive(item: NavLink, pathname: string, search: string) {
  if (item.disabled) return false;
  if (isNavLinkActive(pathname, search, item.href)) return true;
  return item.children?.some((child) => isChildActive(pathname, search, child)) ?? false;
}

interface SidebarProps {
  categories: NavCategory[];
  system: AppSystem;
  onNavigate?: () => void;
  isMobile?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  onMobileClose?: () => void;
}

function CategorySeparator({ name, isCollapsed }: { name: string; isCollapsed: boolean }) {
  if (isCollapsed) return <div className="mx-2 my-2 border-t" style={{ borderColor: "var(--sidebar-border)" }} />;
  return (
    <div className="px-2 pt-1.5 pb-0.5 md:px-3">
      <h3
        className="text-left text-[10px] font-medium uppercase tracking-[0.18em]"
        style={{ color: "var(--sidebar-category-text)" }}
      >
        {name}
      </h3>
    </div>
  );
}

function ItemContent({
  item,
  isActive,
  isCollapsed,
  trailing,
}: {
  item: NavLink;
  isActive: boolean;
  isCollapsed: boolean;
  trailing?: ReactNode;
}) {
  const Icon = item.icon;
  const description = item.description?.trim() ?? "";
  /** Descrições longas ficam ocultas e expandem abaixo no hover (sem reticências). */
  const isLongDescription = description.length > 28;
  const descriptionClass = "text-left text-[11px] leading-snug text-[var(--sidebar-text-muted)]";

  return (
    <div className="flex w-full items-center justify-between gap-1">
      <div className="flex min-w-0 flex-1 items-center gap-2 md:gap-3">
        <div
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full bg-[var(--sidebar-icon-bg)] transition-all duration-300",
            !item.disabled && "group-hover:scale-110 group-hover:bg-[var(--sidebar-icon-bg-hover)]",
            isCollapsed ? "h-10 w-10" : "h-8 w-8 md:h-9 md:w-9"
          )}
        >
          <Icon
            className={cn(
              "shrink-0 transition-colors duration-300",
              isCollapsed ? "h-[18px] w-[18px]" : "h-4 w-4 md:h-[18px] md:w-[18px]",
              isActive
                ? "text-[var(--sidebar-icon-color-active)]"
                : "text-[var(--sidebar-icon-color)]"
            )}
            aria-hidden
          />
        </div>
        {!isCollapsed && (
          <div className="min-w-0 flex-1 text-left">
            <span
              className={cn(
                "flex items-center gap-2 text-left text-xs font-semibold leading-snug md:text-sm",
                isActive
                  ? "text-[var(--sidebar-link-active-text)]"
                  : "text-[var(--sidebar-text)]"
              )}
            >
              <span className="min-w-0">{item.label}</span>
              {item.badge ? (
                <span className="shrink-0 rounded-full bg-[var(--sidebar-icon-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--sidebar-icon-color)]">
                  {item.badge}
                </span>
              ) : null}
            </span>
            {description ? (
              isLongDescription ? (
                <div className="sidebar-desc-hover">
                  <span>
                    <span className={cn("block", descriptionClass)}>{description}</span>
                  </span>
                </div>
              ) : (
                <span className={cn("mt-0.5 block", descriptionClass)}>{description}</span>
              )
            ) : null}
          </div>
        )}
      </div>
      {!isCollapsed ? trailing : null}
    </div>
  );
}

function itemClasses(isActive: boolean, isCollapsed: boolean, disabled?: boolean) {
  return cn(
    "sidebar-link group relative flex w-full items-center gap-2 text-left transition-all duration-200 ease-out",
    isCollapsed ? "justify-center rounded-2xl px-0 py-1" : "min-h-10 rounded-2xl px-2 py-2 md:px-3 md:py-2.5",
    disabled
      ? "cursor-not-allowed opacity-60"
      : cn(
          "hover:translate-x-1 active:scale-[0.98]",
          !isActive && "hover:!bg-[var(--sidebar-link-hover-bg)]"
        ),
    isActive && "font-semibold",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sidebar-focus-ring)]"
  );
}

const activeStyle: CSSProperties = { background: "var(--sidebar-link-active-bg)" };

function MenuItem({
  item,
  pathname,
  search,
  onNavigate,
  isCollapsed,
}: {
  item: NavLink;
  pathname: string;
  search: string;
  onNavigate?: () => void;
  isCollapsed: boolean;
}) {
  const hasChildren = Boolean(item.children?.length);
  const isActive = isItemActive(item, pathname, search);
  const selfActive = !item.disabled && isNavLinkActive(pathname, search, item.href);
  const tooltip = item.description ? `${item.label} — ${item.description}` : item.label;

  if (item.disabled) {
    return (
      <li>
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              role="link"
              aria-disabled="true"
              aria-label={item.badge ? `${item.label} (${item.badge})` : item.label}
              tabIndex={0}
              className={itemClasses(false, isCollapsed, true)}
            >
              <ItemContent item={item} isActive={false} isCollapsed={isCollapsed} />
            </span>
          </TooltipTrigger>
          <TooltipContent side="right">
            {item.badge ? `${item.label} · ${item.badge}` : item.label}
          </TooltipContent>
        </Tooltip>
      </li>
    );
  }

  if (hasChildren && isCollapsed) {
    return (
      <li>
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={itemClasses(isActive, true)}
                  style={isActive ? activeStyle : undefined}
                  aria-label={item.label}
                >
                  <ItemContent item={item} isActive={isActive} isCollapsed />
                </button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent side="right">{tooltip}</TooltipContent>
          </Tooltip>
          <DropdownMenuContent side="right" align="start" className="z-[80] w-60">
            <DropdownMenuLabel>{item.label}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {item.children?.map((child) => {
              const childActive = isChildActive(pathname, search, child);
              return (
                <DropdownMenuItem key={child.href} asChild className="cursor-pointer">
                  <Link
                    href={resolveChildHref(child.href, pathname, search)}
                    onClick={onNavigate}
                    aria-current={childActive ? "page" : undefined}
                    className={cn(childActive && "font-semibold text-[var(--sidebar-icon-color)]")}
                  >
                    {child.label}
                  </Link>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </li>
    );
  }

  if (hasChildren) {
    return (
      <AccordionPrimitive.Item value={item.href} asChild>
        <li>
          <AccordionPrimitive.Header asChild>
            <div>
              <AccordionPrimitive.Trigger
                className={itemClasses(isActive, false)}
                style={isActive ? activeStyle : undefined}
              >
                <ItemContent
                  item={item}
                  isActive={isActive}
                  isCollapsed={false}
                  trailing={
                    <ChevronDown
                      aria-hidden
                      className={cn(
                        "h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180",
                        isActive
                          ? "text-[var(--sidebar-icon-color-active)]"
                          : "text-[var(--sidebar-icon-color)]"
                      )}
                    />
                  }
                />
              </AccordionPrimitive.Trigger>
            </div>
          </AccordionPrimitive.Header>
          <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
            <ul
              className="ml-1.5 mt-1 space-y-1 border-l pb-1 pl-2 md:ml-2 md:pl-3"
              style={{ borderColor: "var(--sidebar-border)" }}
            >
              {item.children?.map((child) => {
                const childActive = isChildActive(pathname, search, child);
                return (
                  <li key={`${item.href}-${child.href}`}>
                    <Link
                      href={resolveChildHref(child.href, pathname, search)}
                      onClick={onNavigate}
                      aria-current={childActive ? "page" : undefined}
                      className={cn(
                        "sidebar-link flex min-h-10 items-center rounded-xl px-3 py-2 text-xs transition-all duration-200 md:text-sm",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sidebar-focus-ring)]",
                        !childActive && "hover:translate-x-1 hover:bg-[var(--sidebar-link-hover-bg)]",
                        childActive &&
                          "font-semibold text-[var(--sidebar-link-active-text)]"
                      )}
                      style={childActive ? activeStyle : undefined}
                    >
                      {child.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </AccordionPrimitive.Content>
        </li>
      </AccordionPrimitive.Item>
    );
  }

  return (
    <li>
      <Tooltip>
        <TooltipTrigger asChild>
          <Link
            href={item.href}
            onClick={onNavigate}
            aria-current={selfActive ? "page" : undefined}
            aria-label={isCollapsed ? item.label : undefined}
            className={itemClasses(isActive, isCollapsed)}
            style={isActive ? activeStyle : undefined}
          >
            <ItemContent item={item} isActive={isActive} isCollapsed={isCollapsed} />
          </Link>
        </TooltipTrigger>
        {isCollapsed ? <TooltipContent side="right">{tooltip}</TooltipContent> : null}
      </Tooltip>
    </li>
  );
}

function CategoryList({
  category,
  pathname,
  search,
  onNavigate,
  isCollapsed,
}: {
  category: NavCategory;
  pathname: string;
  search: string;
  onNavigate?: () => void;
  isCollapsed: boolean;
}) {
  const activeGroups = useMemo(
    () =>
      category.items
        .filter((item) => item.children?.length && isItemActive(item, pathname, search))
        .map((item) => item.href),
    [category.items, pathname, search]
  );
  const [openGroups, setOpenGroups] = useState<string[]>(activeGroups);
  const activeKey = activeGroups.join("|");

  useEffect(() => {
    if (!activeKey) return;
    setOpenGroups((prev) => {
      const missing = activeKey.split("|").filter((href) => !prev.includes(href));
      return missing.length ? [...prev, ...missing] : prev;
    });
  }, [activeKey]);

  const items = category.items.map((item) => (
    <MenuItem
      key={item.href}
      item={item}
      pathname={pathname}
      search={search}
      onNavigate={onNavigate}
      isCollapsed={isCollapsed}
    />
  ));

  return (
    <div>
      <CategorySeparator name={category.label} isCollapsed={isCollapsed} />
      {isCollapsed ? (
        <ul className="space-y-0.5 px-2 md:px-3">{items}</ul>
      ) : (
        <AccordionPrimitive.Root type="multiple" value={openGroups} onValueChange={setOpenGroups} asChild>
          <ul className="space-y-0.5 px-2 md:px-3">{items}</ul>
        </AccordionPrimitive.Root>
      )}
    </div>
  );
}

export function Sidebar({
  categories,
  system,
  onNavigate,
  isMobile,
  onCollapsedChange,
  onMobileClose,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const displayName = user?.name ?? "Usuário";
  const roleLabel = getRoleLabel(user?.role);

  const themeStyles = getSidebarThemeStyles();
  const collapsed = isCollapsed && !isMobile;

  function handleLogout() {
    if (!confirmNavigation()) return;
    logout();
    router.replace(ROUTES.login);
  }

  useEffect(() => {
    if (isMobile) return;
    const stored = localStorage.getItem("sidebar_collapsed");
    if (stored === "true") setIsCollapsed(true);
  }, [isMobile]);

  useEffect(() => {
    onCollapsedChange?.(collapsed);
  }, [collapsed, onCollapsedChange]);

  function toggleCollapsed() {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (!isMobile) localStorage.setItem("sidebar_collapsed", String(next));
      return next;
    });
  }

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          "relative z-50 flex h-full flex-col border-r shadow-xl transition-[width] duration-300 md:shadow-none",
          isMobile && "animate-sidebar-slide-in w-screen",
          !isMobile && (collapsed ? "w-16" : "w-64 md:w-72")
        )}
        style={{ ...themeStyles, background: "var(--sidebar-bg)", borderColor: "var(--sidebar-border)" } as CSSProperties}
        aria-label="Menu principal"
      >
        <div
          className={cn(
            "flex shrink-0 border-b px-2 py-2",
            collapsed ? "justify-center" : "items-center justify-between md:px-3"
          )}
          style={{ borderColor: "var(--sidebar-border)" }}
        >
          {collapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Expandir menu"
              className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--sidebar-link-hover-bg)]"
            >
              <Image
                src="/logo-afirme-alfa.png"
                alt="Afirme Alfabetização"
                width={40}
                height={40}
                className="h-8 w-8 object-contain"
                unoptimized
              />
            </button>
          ) : (
            <>
              <Link
                href={SYSTEM_HOME[system]}
                onClick={onNavigate}
                className="flex min-w-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sidebar-focus-ring)]"
                aria-label="Ir para o painel geral"
              >
                <Image
                  src="/logo-afirme-alfa.png"
                  alt="Afirme Alfabetização"
                  width={921}
                  height={432}
                  className="h-9 w-auto max-w-[148px] object-contain"
                  unoptimized
                  priority
                />
              </Link>
              {isMobile ? (
                <button
                  type="button"
                  onClick={onMobileClose ?? onNavigate}
                  aria-label="Fechar menu"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--sidebar-icon-color)] hover:bg-[var(--sidebar-link-hover-bg)]"
                >
                  <X className="h-5 w-5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={toggleCollapsed}
                  aria-label="Recolher menu"
                  aria-expanded
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--sidebar-icon-color)] hover:bg-[var(--sidebar-link-hover-bg)]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}
            </>
          )}
        </div>

        <div className={cn("shrink-0 px-2 py-2", collapsed ? "px-1" : "md:px-3")}>
          <SystemSwitcher active={system} variant="sidebar" collapsed={collapsed} />
        </div>

        {!collapsed ? (
          <div className="shrink-0 px-2 pb-2 md:px-3">
            <Link
              href={ROUTES.perfil}
              onClick={onNavigate}
              className="flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition-colors hover:bg-[var(--sidebar-link-hover-bg)]"
              style={{ borderColor: "var(--sidebar-border)" }}
            >
              <Avatar className="h-9 w-9">
                <AvatarFallback
                  className="text-xs font-bold text-white"
                  style={{ background: "var(--system-gradient)" }}
                >
                  {getInitials(displayName)}
                </AvatarFallback>
              </Avatar>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold" style={{ color: "var(--sidebar-text)" }}>
                  {displayName}
                </span>
                <span className="block truncate text-xs text-[var(--sidebar-text-muted)]">{roleLabel}</span>
              </span>
              <Pencil className="h-3.5 w-3.5 shrink-0 text-[var(--sidebar-icon-color)]" aria-hidden />
            </Link>
          </div>
        ) : (
          <div className="flex shrink-0 justify-center pb-2">
            <Link
              href={ROUTES.perfil}
              aria-label="Meu perfil"
              className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--sidebar-link-hover-bg)]"
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback
                  className="text-[10px] font-bold text-white"
                  style={{ background: "var(--system-gradient)" }}
                >
                  {getInitials(displayName)}
                </AvatarFallback>
              </Avatar>
            </Link>
          </div>
        )}

        <nav
          key={system}
          className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain py-2 animate-in fade-in-0 slide-in-from-left-2 duration-200"
        >
          {categories.map((category) => (
            <CategoryList
              key={category.label}
              category={category}
              pathname={pathname}
              search={search}
              onNavigate={onNavigate}
              isCollapsed={collapsed}
            />
          ))}
        </nav>

        <footer
          className="shrink-0 border-t p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] md:px-3"
          style={{ borderColor: "var(--sidebar-border)" }}
        >
          {!collapsed ? (
            <p
              className="px-2 pb-1 text-[10px] font-medium uppercase tracking-[0.18em]"
              style={{ color: "var(--sidebar-category-text)" }}
            >
              Configurações
            </p>
          ) : null}
          <Link
            href={ROUTES.perfil}
            onClick={onNavigate}
            aria-label="Configurações"
            className={itemClasses(pathname === ROUTES.perfil, collapsed)}
            style={pathname === ROUTES.perfil ? activeStyle : undefined}
          >
            <div className="flex w-full items-center gap-2">
              <div
                className={cn(
                  "flex shrink-0 items-center justify-center rounded-full bg-[var(--sidebar-icon-bg)]",
                  collapsed ? "h-10 w-10" : "h-8 w-8"
                )}
              >
                <Settings className="h-4 w-4 text-[var(--sidebar-icon-color)]" />
              </div>
              {!collapsed ? (
                <span className="text-sm font-semibold" style={{ color: "var(--sidebar-text)" }}>
                  Configurações
                </span>
              ) : null}
            </div>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sair"
            className={cn(itemClasses(false, collapsed), "mt-1")}
          >
            <div className="flex w-full items-center gap-2">
              <div
                className={cn(
                  "flex shrink-0 items-center justify-center rounded-full bg-[var(--sidebar-icon-bg)]",
                  collapsed ? "h-10 w-10" : "h-8 w-8"
                )}
              >
                <LogOut className="h-4 w-4 text-[var(--sidebar-icon-color)]" />
              </div>
              {!collapsed ? (
                <span className="flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--sidebar-text)" }}>
                  <LogOut className="h-4 w-4" />
                  Sair
                </span>
              ) : null}
            </div>
          </button>
        </footer>
      </aside>
    </TooltipProvider>
  );
}
