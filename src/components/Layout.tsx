import React, { useEffect } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckSquare,
  Clock,
  Copy,
  FileCheck2,
  FileSpreadsheet,
  Headphones,
  Kanban,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Ticket as TicketIcon,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  evaluateCampusModule,
  isCampusPageVisible,
  isPageAllowed,
  PAGE_TO_CAMPUS_MODULE,
} from '../lib/domain.ts';
import type {
  CampusRolloutConfig,
  DatasetMode,
  EditionMode,
  PageId,
  RoleId,
} from '../lib/types.ts';

const NAV_META: Record<PageId, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  board: { label: 'Tablero de Postventa', icon: Kanban },
  postventa: { label: 'Avance postventa', icon: Headphones },
  home: { label: 'Inicio ejecutivo', icon: LayoutDashboard },
  attendance: { label: 'Control de asistencia', icon: CheckSquare },
  documents: { label: 'Documentos y TyC', icon: FileCheck2 },
  sales: { label: 'Venta vs. asistencia', icon: BarChart3 },
  students: { label: 'Directorio NI / RI', icon: Users },
  tickets: { label: 'Tickets Banner', icon: TicketIcon },
  productivity: { label: 'Productividad', icon: TrendingUp },
  risks: { label: 'Radar de riesgos', icon: AlertTriangle },
  calendar: { label: 'Calendario de asistencia', icon: CalendarDays },
  imports: { label: 'Centro de importaciones', icon: FileSpreadsheet },
  history: { label: 'Histórico y auditoría', icon: Clock },
  admin: { label: 'Administración', icon: Settings },
};

function getNavGroups(role: RoleId): Array<{ title: string; keys: PageId[] }> {
  if (role === 'operations') {
    return [{ title: 'OPERACIÓN', keys: ['home', 'documents'] }];
  }
  if (role === 'advisor') {
    return [{ title: 'POSTVENTA', keys: ['board'] }];
  }
  if (role === 'team_leader') {
    return [{ title: 'POSTVENTA · EQUIPO', keys: ['board', 'productivity', 'risks'] }];
  }
  if (role === 'banner') {
    return [{ title: 'ATENCIÓN', keys: ['tickets'] }];
  }
  if (role === 'director') {
    return [
      {
        title: 'MI CAMPUS',
        keys: ['home', 'attendance', 'postventa', 'documents', 'students'],
      },
      { title: 'SOPORTE', keys: ['tickets', 'history'] },
    ];
  }
  return [
    { title: 'CENTRO DE CONTROL', keys: ['home', 'board', 'risks'] },
    {
      title: 'OPERACIÓN',
      keys: ['postventa', 'attendance', 'documents', 'students', 'calendar', 'tickets'],
    },
    { title: 'ANÁLISIS', keys: ['sales', 'productivity'] },
    { title: 'ADMINISTRACIÓN', keys: ['imports', 'history', 'admin'] },
  ];
}

export function Layout({
  role,
  teamAdvisor,
  roster,
  teamLeaders = [],
  edition,
  datasetMode = 'pilot',
  page,
  sidebarFolded,
  mobileMenuOpen,
  roomStatus,
  toastMessage,
  navBadges = {},
  campusModules,
  onNavigate,
  onRoleChange,
  onEditionChange,
  onDatasetModeChange,
  onToggleSidebar,
  onToggleMobileMenu,
  onShareRoom,
  children,
}: {
  role: RoleId;
  teamAdvisor: string;
  roster: string[];
  teamLeaders?: string[];
  edition: EditionMode;
  datasetMode?: DatasetMode;
  page: PageId;
  sidebarFolded: boolean;
  mobileMenuOpen: boolean;
  roomStatus: 'connecting' | 'connected' | 'local' | 'offline';
  toastMessage: string;
  navBadges?: Partial<Record<PageId, number>>;
  campusModules?: CampusRolloutConfig;
  onNavigate: (p: PageId) => void;
  onRoleChange: (value: string) => void;
  onEditionChange: (mode: EditionMode) => void;
  onDatasetModeChange?: (mode: DatasetMode) => void;
  onToggleSidebar: () => void;
  onToggleMobileMenu: (open: boolean) => void;
  onShareRoom: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onToggleMobileMenu(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen, onToggleMobileMenu]);

  const groups = getNavGroups(role);
  const roleSelectValue =
    role === 'advisor'
      ? `advisor:${teamAdvisor}`
      : role === 'team_leader'
        ? `team_leader:${teamAdvisor}`
        : role;
  const avatarText =
    role === 'operations'
      ? 'OP'
      : role === 'advisor'
        ? 'AS'
        : role === 'team_leader'
          ? 'TL'
          : role === 'director'
            ? 'DI'
            : role === 'supervisor'
              ? 'SU'
              : role === 'banner'
                ? 'BA'
                : 'AD';

  const breadcrumbTitle =
    role === 'operations' && page === 'home'
      ? 'Operaciones'
      : role === 'director' && page === 'home'
        ? 'Mi campus'
        : NAV_META[page]?.label || 'Inicio';

  const navContent = (
    <>
      <div className="flex items-center justify-between px-2 pb-5">
        <div className="flex items-center gap-3">
          <div className="rounded-[11px] border border-white/25 px-2.5 py-1 text-[22px] font-black tracking-[-0.07em] text-white">
            UTC
          </div>
          <div>
            <strong className="block text-[14.5px] font-bold text-white leading-tight">
              Gestor Onboarding
            </strong>
            <small className="text-[11px] text-[#9db3cc]">Control operativo</small>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onToggleMobileMenu(false)}
          aria-label="Cerrar menú"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#c4d3e3] hover:bg-white/10 hover:text-white md:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Navegación principal" className="flex-1">
        {groups.map((group) => {
          const items = group.keys.filter(
            (k) =>
              isPageAllowed(role, k, edition) &&
              isCampusPageVisible(campusModules, k, role),
          );
          if (!items.length) return null;
          return (
            <div key={group.title} className="mb-3">
              <div className="mx-3 mt-3 mb-1.5 text-[10px] font-bold tracking-[0.14em] text-[#8da6bf]">
                {group.title}
              </div>
              {items.map((key) => {
                const meta = NAV_META[key];
                const Icon = meta.icon;
                const active = page === key;
                const displayLabel =
                  role === 'operations' && key === 'home'
                    ? 'Resumen por campus'
                    : role === 'director' && key === 'home'
                      ? 'Mi campus'
                      : meta.label;
                const modId = role === 'director' ? PAGE_TO_CAMPUS_MODULE[key] : undefined;
                const modInfo =
                  modId && campusModules
                    ? evaluateCampusModule(campusModules, modId)
                    : null;
                const isScheduled = Boolean(modInfo && modInfo.status === 'Programado');
                const badgeCount = isScheduled ? 0 : navBadges[key] ?? 0;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onNavigate(key);
                      onToggleMobileMenu(false);
                    }}
                    className={`my-0.5 flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] transition-colors ${
                      active
                        ? 'bg-white/12 font-semibold text-white shadow-[inset_3px_0_0_#6caeff]'
                        : isScheduled
                          ? 'text-[#8ea5be] hover:bg-white/6 hover:text-[#c4d3e3]'
                          : 'text-[#c4d3e3] hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{displayLabel}</span>
                    {isScheduled && modInfo ? (
                      <span
                        title={`Se habilita el ${modInfo.shortDateLabel}`}
                        className="shrink-0 rounded-[5px] bg-white/10 px-1.5 py-[1px] text-[10px] font-semibold tabular-nums text-[#b9cde2]"
                      >
                        {modInfo.compactDateLabel}
                      </span>
                    ) : (
                      badgeCount > 0 && (
                        <span
                          className={`shrink-0 rounded-[5px] px-1.5 py-[1px] text-[10.5px] font-bold tabular-nums ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-white/10 text-[#c9daee]'
                          }`}
                        >
                          {badgeCount > 99 ? '99+' : badgeCount}
                        </span>
                      )
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-white/10 px-2.5 pt-3.5 text-[11px] leading-relaxed text-[#9db3cc]">
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-[7px] bg-white/10 p-0.5 lg:hidden">
          <button
            type="button"
            onClick={() => onEditionChange('externo')}
            className={`rounded-[5px] px-2 py-1 text-[11px] font-semibold transition-colors ${
              edition === 'externo'
                ? 'bg-white text-[#11253d]'
                : 'text-[#c4d3e3] hover:text-white'
            }`}
          >
            Campus y Op.
          </button>
          <button
            type="button"
            onClick={() => onEditionChange('completo')}
            className={`rounded-[5px] px-2 py-1 text-[11px] font-semibold transition-colors ${
              edition === 'completo'
                ? 'bg-white text-[#11253d]'
                : 'text-[#c4d3e3] hover:text-white'
            }`}
          >
            Completa
          </button>
        </div>
        <div className="font-semibold text-[#c4d3e3]">
          {edition === 'externo' ? 'DEMO PÚBLICA · CAMPUS Y OP.' : 'DEMO OPERATIVA · COMPLETA'}
        </div>
        <div>Datos ficticios · Sin conexión a Salesforce</div>
      </div>
    </>
  );

  return (
    <div
      className={`min-h-screen bg-[#f3f6fa] md:grid ${
        sidebarFolded ? 'md:grid-cols-[minmax(0,1fr)]' : 'md:grid-cols-[242px_minmax(0,1fr)]'
      }`}
    >
      {/* Desktop Sidebar */}
      {!sidebarFolded && (
        <aside
          id="sidebar"
          className="utc-scroll sticky top-0 hidden h-screen flex-col overflow-y-auto bg-[#11253d] px-3.5 py-5 text-white md:flex"
        >
          {navContent}
        </aside>
      )}

      {/* Mobile Drawer + Backdrop */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="fixed inset-0 bg-[#0d1d31]/60"
            onClick={() => onToggleMobileMenu(false)}
            aria-hidden="true"
          />
          <aside className="utc-scroll fixed inset-y-0 left-0 z-50 flex w-[258px] max-w-[85vw] flex-col overflow-y-auto bg-[#11253d] px-3.5 py-5 text-white shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[#e2e9f0] bg-white px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => onToggleMobileMenu(true)}
              aria-label="Abrir menú"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[7px] bg-[#eef3f8] text-[#13283d] hover:bg-[#e1eaf3] md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onToggleSidebar}
              aria-expanded={!sidebarFolded}
              aria-controls="sidebar"
              className="hidden items-center gap-1.5 rounded-[7px] border border-[#d6e0ea] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#13283d] hover:bg-[#f1f6fd] md:inline-flex whitespace-nowrap"
            >
              {sidebarFolded ? (
                <>
                  <PanelLeftOpen className="h-3.5 w-3.5" /> Mostrar menú
                </>
              ) : (
                <>
                  <PanelLeftClose className="h-3.5 w-3.5" /> Ocultar menú
                </>
              )}
            </button>

            <div className="flex min-w-0 items-center gap-1.5 truncate">
              <strong className="truncate text-[14px] font-bold text-[#13283d]">
                {breadcrumbTitle}
              </strong>
              <span className="hidden text-[12.5px] text-[#5f7286] sm:inline">
                / UTC Presencial
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-[6px] bg-[#e9f0f8] px-2 py-1 text-[11px] font-semibold text-[#355575] xl:inline-flex">
              <span className="inline-block h-[7px] w-[7px] rounded-full bg-[#22a174]" />
              Demo pública
            </span>

            <div
              role="group"
              aria-label="Alcance de demostración"
              className="hidden items-center rounded-[7px] border border-[#e2e9f0] bg-[#f7f9fc] p-0.5 lg:inline-flex"
            >
              <button
                type="button"
                onClick={() => onEditionChange('externo')}
                className={`rounded-[5px] px-2 py-1 text-[11px] font-semibold transition-colors ${
                  edition === 'externo'
                    ? 'bg-white text-[#1764ce] shadow-xs'
                    : 'text-[#5f7286] hover:text-[#13283d]'
                }`}
              >
                Campus y Op.
              </button>
              <button
                type="button"
                onClick={() => onEditionChange('completo')}
                className={`rounded-[5px] px-2 py-1 text-[11px] font-semibold transition-colors ${
                  edition === 'completo'
                    ? 'bg-white text-[#1764ce] shadow-xs'
                    : 'text-[#5f7286] hover:text-[#13283d]'
                }`}
              >
                Demo completa
              </button>
            </div>

            <select
              aria-label="Cambiar perfil de demostración"
              value={roleSelectValue}
              onChange={(e) => onRoleChange(e.target.value)}
              className="max-w-[205px] rounded-[8px] border border-[#d8e1e9] bg-[#f7f9fc] px-2 py-1.5 text-[12px] font-medium text-[#13283d] sm:max-w-[235px] sm:px-2.5 sm:text-[12.5px]"
            >
              <optgroup label="Operación en campus">
                <option value="director">Vista director · Ecatepec</option>
                <option value="operations">Vista operaciones</option>
              </optgroup>
              {edition === 'completo' && (
                <>
                  <optgroup label="Control y atención">
                    <option value="supervisor">Vista supervisor</option>
                    <option value="banner">Vista equipo Banner</option>
                    <option value="admin">Vista administrador</option>
                  </optgroup>
                  {teamLeaders.length > 0 && (
                    <optgroup label="Team Leaders de Postventa">
                      {teamLeaders.map((name) => (
                        <option key={name} value={`team_leader:${name}`}>
                          Vista team leader · {name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {roster.length > 0 && (
                    <optgroup label="Asesores de Postventa">
                      {roster.map((name) => (
                        <option key={name} value={`advisor:${name}`}>
                          Vista asesor · {name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </>
              )}
            </select>

            <div
              className="hidden h-9 w-9 shrink-0 place-items-center rounded-full bg-[#e4edfd] text-[12px] font-extrabold text-[#174c95] sm:grid"
              aria-hidden="true"
            >
              {avatarText}
            </div>
          </div>
        </header>

        {/* Demo notice + dataset switcher + room link */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d7e4f3] bg-[#edf4fc] px-3 py-2 text-[12px] text-[#385575] sm:px-6">
          <p className="m-0 leading-snug">
            <strong>Demo operativa.</strong> Datos ficticios con trazabilidad por oportunidad. No introduzcas datos reales de alumnos ni archivos institucionales.
          </p>
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            {edition === 'completo' && onDatasetModeChange && (
              <div
                role="group"
                aria-label="Escenario de datos"
                className="inline-flex max-w-full flex-wrap items-center rounded-[7px] border border-[#c7d7ea] bg-white p-0.5 text-[11px]"
              >
                <button
                  type="button"
                  onClick={() => onDatasetModeChange('pilot')}
                  className={`rounded-[5px] px-2 py-0.5 font-semibold transition-colors ${
                    datasetMode === 'pilot'
                      ? 'bg-[#1764ce] text-white'
                      : 'text-[#46586a] hover:text-[#13283d]'
                  }`}
                >
                  Base piloto (21 campus)
                </button>
                <button
                  type="button"
                  onClick={() => onDatasetModeChange('scale90d')}
                  className={`rounded-[5px] px-2 py-0.5 font-semibold transition-colors ${
                    datasetMode === 'scale90d'
                      ? 'bg-[#1764ce] text-white'
                      : 'text-[#46586a] hover:text-[#13283d]'
                  }`}
                >
                  90 días · 15,000 reg.
                </button>
              </div>
            )}
            <span
              role="status"
              className={`text-[11.5px] font-semibold ${
                roomStatus === 'connected'
                  ? 'text-[#12664a]'
                  : roomStatus === 'local'
                    ? 'text-[#355575]'
                    : roomStatus === 'offline'
                      ? 'text-[#a82c3c]'
                      : 'text-[#5f7286]'
              }`}
            >
              {roomStatus === 'connected'
                ? 'Sala sincronizada (multidispositivo)'
                : roomStatus === 'local'
                  ? 'Guardado en este navegador'
                  : roomStatus === 'offline'
                    ? 'Sin conexión · reintentando'
                    : 'Conectando sala…'}
            </span>
            <button
              type="button"
              onClick={onShareRoom}
              className="inline-flex items-center gap-1 rounded-[7px] border border-[#c7d7ea] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#13283d] hover:bg-[#f5f9ff]"
            >
              <Copy className="h-3 w-3" /> Copiar enlace de sala
            </button>
          </div>
        </div>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 py-5 sm:px-6 sm:py-6">
          {children}
        </main>
      </div>

      {/* Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 max-w-[calc(100vw-32px)] rounded-[10px] bg-[#173a56] px-4 py-3 text-[13px] font-medium text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
