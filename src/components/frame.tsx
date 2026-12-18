import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Activity, ChartNoAxesCombined, ChevronsUpDown, CircleAlert, CircleHelp, LayoutDashboard, Layers2, ListTodo, Menu, Moon, Plus, Server, Settings, SlidersHorizontal, Sun } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { Button, buttonVariants } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Feedback } from '@/components/common';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { Pool } from '@/demo';
import { problemCount } from '@/report';

export const primary = [
  { path: '/', name: 'Overview', icon: LayoutDashboard },
  { path: '/machines', name: 'Machines', icon: Server },
  { path: '/jobs', name: 'Jobs now', icon: ListTodo },
  { path: '/history', name: 'History', icon: ChartNoAxesCombined },
  { path: '/job-sizes', name: 'Job sizes', icon: SlidersHorizontal },
  { path: '/settings', name: 'Settings', icon: Settings },
];

export const secondary = [
  { path: '/problems', name: 'Problems', icon: CircleAlert },
  { path: '/live', name: 'Live view', icon: Activity },
];

type Navigation = {
  pool: Pool;
  pools: Pool[];
  onPool: (id: string) => void;
};

type RailProps = Navigation & { dark: boolean; toggleTheme: () => void; close?: () => void };
function Rail({ pool, pools, onPool, dark, toggleTheme, close }: RailProps) {
  const count = problemCount(pool.report);
  function navItem({ path, name, icon: Icon }: typeof primary[number]) {
    return (
      <NavLink key={path} to={path} end onClick={close} className={({ isActive }) => cn('flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground', isActive && 'bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground')}>
        <Icon aria-hidden="true" className="size-[17px] shrink-0" strokeWidth={1.7} />{name}
        {path === '/problems' && count > 0 && <span aria-hidden="true" className="ml-auto grid min-w-5 place-items-center rounded-full bg-danger-surface px-1 text-[11px] leading-5 text-destructive">{count}</span>}
      </NavLink>
    );
  }
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-3.5 pb-3.5">
      <Link to="/" onClick={close} className="mb-1.5 flex h-14 shrink-0 items-center gap-2.5 rounded-lg px-2">
        <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground"><Layers2 aria-hidden="true" className="size-[17px]" /></span>
        <span className="text-[1.0625rem] font-semibold tracking-[-0.025em]">Muster</span>
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="h-12 w-full justify-start gap-2.5 border-border bg-background px-2.5" aria-label={'Switch pool: ' + pool.name}>
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-accent text-xs font-semibold text-accent-foreground">{pool.name.charAt(0)}</span>
            <span className="min-w-0 flex-1 text-left"><span className="block truncate leading-tight font-semibold">{pool.name}</span><span className="block text-[11px] leading-tight font-normal text-muted-foreground">Sample pool</span></span>
            <ChevronsUpDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-48">
          <DropdownMenuRadioGroup value={pool.id} onValueChange={onPool}>
            {pools.map((candidate) => <DropdownMenuRadioItem key={candidate.id} value={candidate.id}>{candidate.name}</DropdownMenuRadioItem>)}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link to="/first-visit" state={{ backToOverview: true }} onClick={close}><Plus aria-hidden="true" />New pool</Link></DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <nav aria-label="Main navigation" className="mt-6 grid gap-1">
        <p className="mb-1 px-2.5 text-[0.6875rem] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Pool</p>
        {primary.map(navItem)}
        <div className="my-2.5 mx-2.5 border-t" aria-hidden="true" />
        {secondary.map(navItem)}
      </nav>
      <div className="mt-auto pt-6">
        {navItem({ path: '/about', name: 'About this prototype', icon: CircleHelp })}
        <div className="mt-2 flex items-center justify-between gap-1 border-t pt-2.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" className="h-10 min-w-0 justify-start gap-2.5 px-2 text-left" aria-label="Account menu">
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground">MC</span>
              <span className="min-w-0"><span className="block truncate text-xs leading-tight font-semibold">Mira Chen</span><span className="text-[11px] text-muted-foreground">Sample account</span></span>
              <ChevronsUpDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
            </Button></DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top">
              <DropdownMenuItem asChild><Link to="/first-visit" state={{ backToOverview: true }} onClick={close}>Preview first visit</Link></DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" size="icon" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme} className="shrink-0 text-muted-foreground hover:text-foreground">
            {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Frame({ children, screen, ...navigation }: Navigation & { screen: string; children: ReactNode }) {
  const { dark, toggleTheme } = useTheme();
  const [mobile, setMobile] = useState(false);
  const main = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const previous = useRef(pathname);
  useLayoutEffect(() => {
    document.title = screen + ' · Muster';
    if (previous.current !== pathname) {
      previous.current = pathname;
      main.current?.focus();
      window.scrollTo(0, 0);
    }
  }, [pathname, screen]);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[224px_minmax(0,1fr)]">
      <button type="button" className={cn(buttonVariants(), 'sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50')} onClick={() => main.current?.focus()}>Skip to main content</button>
      <aside className="sticky top-0 hidden h-dvh border-r bg-sidebar lg:block"><Rail {...navigation} dark={dark} toggleTheme={toggleTheme} /></aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-2 border-b bg-background/95 px-3 py-1 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Sheet open={mobile} onOpenChange={setMobile}>
              <SheetTrigger asChild><Button size="icon" variant="outline" className="size-9 shrink-0 lg:hidden" aria-label="Open navigation"><Menu aria-hidden="true" /></Button></SheetTrigger>
              <SheetContent side="left" className="w-64 max-w-[85vw] gap-0 bg-sidebar">
                <SheetTitle className="sr-only">Navigation</SheetTitle><SheetDescription className="sr-only">Choose a pool or a page.</SheetDescription>
                <Rail {...navigation} dark={dark} toggleTheme={toggleTheme} close={() => setMobile(false)} />
              </SheetContent>
            </Sheet>
            <Breadcrumb className="min-w-0">
              <BreadcrumbList className="flex-nowrap gap-1.5 text-xs sm:text-sm">
                <BreadcrumbItem className="min-w-0 max-w-12 shrink-0 sm:max-w-40"><BreadcrumbLink asChild><Link className="truncate" title={navigation.pool.name} to="/">{navigation.pool.name}</Link></BreadcrumbLink></BreadcrumbItem>
                <BreadcrumbSeparator className="shrink-0" />
                <BreadcrumbItem className="min-w-0"><BreadcrumbPage className="wrap-anywhere font-medium sm:truncate" title={screen}>{screen}</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <Badge variant="outline" className="h-6 border-border bg-secondary px-2.5 text-[11px] font-medium text-muted-foreground">Prototype</Badge>
            <Feedback screen={screen} compact iconOnNarrow />
          </div>
        </header>
        <main ref={main} tabIndex={-1} className="mx-auto grid max-w-[92rem] gap-4 px-4 pt-6 pb-12 focus:outline-none sm:gap-5 sm:px-6 sm:pt-8 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
