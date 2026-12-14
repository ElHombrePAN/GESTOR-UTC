/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppModals, type ActiveModal } from './components/AppModals.tsx';
import { Layout } from './components/Layout.tsx';
import { CampusModuleGate, ReturnContextBanner } from './components/ui.tsx';
import {
  downloadCsvFile,
  fetchRoomEvents,
  isLocalRoomStorageKey,
  postChunkedCut,
  postRoomEvent,
  resolveRoomId,
  type ChunkedCutProgress,
} from './lib/api.ts';
import {
  actorName,
  advisorFor,
  ALL_IMPORT_FIELDS,
  applyRoomEvent,
  buildCutCommitPayload,
  buildReverseCutPayload,
  canReassignTask,
  canSeeAdvisorIdentity,
  compareAttendance,
  computeNavBadges,
  csvEncode,
  defaultPageForRole,
  EMPTY_FILTERS,
  EMPTY_TICKET_FILTERS,
  evaluateCampusModule,
  findStudentByKey,
  formatRecompraLabel,
  formatTermsAcceptedLabel,
  getFilteredRecompraRecords,
  getFilteredRecords,
  getRoster,
  getScopedRecords,
  getTeamLeaders,
  getTicketScope,
  IMPORT_LABELS,
  isCampusModuleActive,
  isCampusPageVisible,
  isEligibleForCapture,
  isPageAllowed,
  nextTaskFolio,
  PAGE_TO_CAMPUS_MODULE,
  scheduleStatus,
  studentMatchesFilters,
  type CutDryRunResult,
} from './lib/domain.ts';
import type { RoomEventKind } from './lib/roomStore.ts';
import {
  createScale90DayState,
  createSeedState,
  formatDateMX,
} from './lib/seed.ts';
import type {
  AttendanceBatch,
  AttendanceLog,
  AttendanceQuickFilter,
  AttendanceSource,
  CalendarRule,
  CampusModuleId,
  CampusModuleMode,
  CatalogStore,
  DatasetMode,
  DirectorContactStatus,
  DocumentStatus,
  EditionMode,
  Filters,
  OfficialSource,
  PageId,
  PostventaStatus,
  RoleId,
  StudentRecord,
  TeamTaskEvent,
  TeamTaskState,
  Ticket,
  TicketFiltersState,
  ZoneName,
} from './lib/types.ts';
import {
  AdminView,
  CalendarView,
  HistoryView,
  ImportsView,
} from './views/AdminOpsViews.tsx';
import {
  ProductivityView,
  RisksView,
  SalesView,
} from './views/AnalyticsViews.tsx';
import {
  AttendanceView,
  StudentsView,
} from './views/AttendanceStudentsView.tsx';
import { DocumentsView, type TermsFilter } from './views/DocumentsView.tsx';
import {
  DirectorHomeView,
  ExecutiveHomeView,
  OperationsHomeView,
} from './views/HomeViews.tsx';
import { PostventaCampusView, TeamBoardView } from './views/PostventaViews.tsx';
import { TicketsView } from './views/TicketsView.tsx';

interface NavigationOrigin {
  fromPage: PageId;
  label: string;
  detail: string;
}

export default function App() {
  const [roomId] = useState<string>(() => resolveRoomId());
  const [datasetMode, setDatasetMode] = useState<DatasetMode>('pilot');
  const [data, setData] = useState(() => createSeedState());
  const revRef = useRef(0);
  const busyRef = useRef(false);
  const [roomStatus, setRoomStatus] = useState<'connecting' | 'connected' | 'local' | 'offline'>(
    'connecting',
  );

  // Navigation & Profile state — defaults to Campus y Operaciones for publication (?modo=completo opens full demo)
  const [edition, setEdition] = useState<EditionMode>(() => {
    const modo = new URLSearchParams(window.location.search).get('modo');
    return modo === 'completo' ? 'completo' : 'externo';
  });
  const [role, setRole] = useState<RoleId>('director');
  const [teamAdvisor, setTeamAdvisor] = useState('');
  const [page, setPage] = useState<PageId>('home');
  const [navOrigin, setNavOrigin] = useState<NavigationOrigin | null>(null);

  // Chunked cut progress & retry state (V0.8 item 4)
  const [cutProgress, setCutProgress] = useState<ChunkedCutProgress | null>(null);
  const failedCutRetryRef = useRef<{
    rows: Array<Record<string, unknown>>;
    cut: ReturnType<typeof buildCutCommitPayload>['cut'];
    scope: 'full' | 'partial';
    uploadId: string;
    failedChunkIndex: number;
  } | null>(null);

  // Shell UI state
  const [sidebarFolded, setSidebarFolded] = useState(
    () => window.localStorage.getItem('utc-menu-folded') === 'true',
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  // Operational filter & view states
  const [ev, setEv] = useState('Inicio de clases');
  const [source, setSource] = useState<AttendanceSource>('director');
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [attFilter, setAttFilter] = useState<AttendanceQuickFilter>('Todos');
  const [query, setQuery] = useState('');
  const [pageIdx, setPageIdx] = useState(0);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [focusSearchTrigger, setFocusSearchTrigger] = useState(0);
  const [studentTab, setStudentTab] = useState<'ni' | 'ri'>('ni');

  // Postventa & Board state
  const [pvCampus, setPvCampus] = useState('');
  const [pvSelected, setPvSelected] = useState('');
  const [pvPending, setPvPending] = useState(false);
  const [pvPage, setPvPage] = useState(0);
  const [boardScope, setBoardScope] = useState<'mine' | 'all'>('mine');
  const [boardCampus, setBoardCampus] = useState('');
  const [boardOwner, setBoardOwner] = useState('');

  // Tickets, Documents & Risks state
  const [ticketView, setTicketView] = useState<'dashboard' | 'queue'>('queue');
  const [ticketFilters, setTicketFilters] = useState<TicketFiltersState>(EMPTY_TICKET_FILTERS);
  const [docPreset, setDocPreset] = useState<{
    doc?: DocumentStatus | 'Todos';
    terms?: TermsFilter;
    nonce: number;
  } | null>(null);
  const [riskKey, setRiskKey] = useState('');

  // Modal state
  const [modal, setModal] = useState<ActiveModal>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(''), 3400);
  }, []);

  // Room sync (uses /api/team when available, falls back seamlessly to localStorage on GitHub Pages)
  const syncRoom = useCallback(async () => {
    if (datasetMode === 'scale90d') return;
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      const since = revRef.current;
      const { events: incoming, mode } = await fetchRoomEvents(roomId, since);
      const fresh = incoming.filter((item) => item.rev > revRef.current);
      if (fresh.length > 0) {
        const latestRev = fresh[fresh.length - 1].rev;
        revRef.current = latestRev;
        setData((prev) => {
          let next = prev;
          for (const item of fresh) {
            next = applyRoomEvent(next, item);
          }
          return next;
        });
      }
      setRoomStatus(mode === 'local' ? 'local' : 'connected');
    } catch {
      setRoomStatus('offline');
    } finally {
      busyRef.current = false;
    }
  }, [roomId, datasetMode]);

  useEffect(() => {
    if (datasetMode === 'scale90d') return;
    syncRoom();
    const interval = window.setInterval(() => {
      if (!document.hidden) syncRoom();
    }, 7000);
    const onVisibility = () => {
      if (!document.hidden) syncRoom();
    };
    const onStorage = (e: StorageEvent) => {
      if (isLocalRoomStorageKey(e.key, roomId)) syncRoom();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('storage', onStorage);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('storage', onStorage);
    };
  }, [syncRoom, roomId, datasetMode]);

  const commitRoom = useCallback(
    async (kind: RoomEventKind, body: Record<string, unknown>): Promise<number | null> => {
      // In 90-day 15,000-record synthetic exploration mode, apply changes in-memory cleanly without polluting the pilot room
      if (datasetMode === 'scale90d') {
        const nextRev = revRef.current + 1;
        revRef.current = nextRev;
        setData((prev) => applyRoomEvent(prev, { kind, body, rev: nextRev }));
        return nextRev;
      }
      if (busyRef.current) {
        showToast('Espera la sincronización en curso e intenta de nuevo');
        return null;
      }
      busyRef.current = true;
      try {
        const res = await postRoomEvent(roomId, revRef.current, kind, body);
        if (!res.ok) {
          if (res.conflict) {
            const { events: incoming } = await fetchRoomEvents(roomId, revRef.current);
            const fresh = incoming.filter((item) => item.rev > revRef.current);
            if (fresh.length > 0) {
              revRef.current = fresh[fresh.length - 1].rev;
              setData((prev) => {
                let next = prev;
                for (const item of fresh) {
                  next = applyRoomEvent(next, item);
                }
                return next;
              });
            }
          }
          showToast(res.error);
          return null;
        }
        if (res.rev > revRef.current) {
          revRef.current = res.rev;
          setData((prev) => applyRoomEvent(prev, { kind, body, rev: res.rev }));
        }
        setRoomStatus(res.mode === 'local' ? 'local' : 'connected');
        return res.rev;
      } catch {
        setRoomStatus('offline');
        showToast('Sin conexión con la sala. Intenta de nuevo.');
        return null;
      } finally {
        busyRef.current = false;
      }
    },
    [roomId, showToast, datasetMode],
  );

  const roster = useMemo(() => getRoster(data.teamUsers), [data.teamUsers]);
  const teamLeaders = useMemo(() => getTeamLeaders(data.teamUsers), [data.teamUsers]);

  // Switch between reproducible small pilot baseline (21 campuses, Ecatepec 58 NI) and 90-day 15,000-record dataset
  const handleDatasetModeChange = useCallback(
    async (mode: DatasetMode) => {
      if (mode === datasetMode) return;
      setModal(null);
      setNavOrigin(null);
      setFilters(EMPTY_FILTERS);
      setPageIdx(0);
      setPvPage(0);
      if (mode === 'scale90d') {
        setDatasetMode('scale90d');
        const scaleState = createScale90DayState(15000);
        setData(scaleState);
        revRef.current = 10000;
        showToast('Escenario sintético cargado: 90 días · 15,000 registros en 21 planteles');
      } else {
        setDatasetMode('pilot');
        revRef.current = 0;
        const fresh = createSeedState();
        setData(fresh);
        try {
          const { events: incoming, mode: syncMode } = await fetchRoomEvents(roomId, 0);
          if (incoming.length > 0) {
            revRef.current = incoming[incoming.length - 1].rev;
            setData(() => {
              let next = fresh;
              for (const item of incoming) {
                next = applyRoomEvent(next, item);
              }
              return next;
            });
          }
          setRoomStatus(syncMode === 'local' ? 'local' : 'connected');
        } catch {
          // keep fresh seed
        }
        showToast('Base piloto restaurada (21 planteles · Ecatepec 58 NI)');
      }
    },
    [datasetMode, roomId, showToast],
  );

  // Complete clean reset when switching profile
  const resetTransientViewState = useCallback((nextRole?: RoleId) => {
    setFilters(EMPTY_FILTERS);
    setAttFilter('Todos');
    setQuery('');
    setPageIdx(0);
    setPvCampus('');
    setPvSelected('');
    setPvPending(false);
    setPvPage(0);
    setBoardCampus('');
    setBoardOwner('');
    setBoardScope(nextRole === 'team_leader' ? 'all' : 'mine');
    setTicketFilters(EMPTY_TICKET_FILTERS);
    setTicketView(nextRole === 'director' ? 'queue' : 'dashboard');
    setDocPreset(null);
    setRiskKey('');
    setStudentTab('ni');
    setNavOrigin(null);
    setModal(null);
  }, []);

  const handleRoleChange = (val: string) => {
    if (val.startsWith('advisor:')) {
      resetTransientViewState('advisor');
      const advisorName = val.slice('advisor:'.length);
      setRole('advisor');
      setTeamAdvisor(advisorName);
      setSource('director');
      setPage('board');
    } else if (val.startsWith('team_leader:')) {
      resetTransientViewState('team_leader');
      const leaderName = val.slice('team_leader:'.length);
      setRole('team_leader');
      setTeamAdvisor(leaderName);
      setSource('director');
      setPage('board');
    } else {
      const nextRole = val as RoleId;
      resetTransientViewState(nextRole);
      setRole(nextRole);
      setTeamAdvisor('');
      setSource(nextRole === 'director' ? 'director' : data.officialSource);
      setPage(defaultPageForRole(nextRole));
    }
    window.scrollTo(0, 0);
    showToast('Perfil de demostración cambiado');
  };

  const handleEditionChange = (mode: EditionMode) => {
    setEdition(mode);
    if (mode === 'externo' && role !== 'director' && role !== 'operations') {
      resetTransientViewState('director');
      setRole('director');
      setTeamAdvisor('');
      setSource('director');
      setPage('home');
      showToast('Modo Solo Campus y Operaciones activado');
    } else {
      showToast(
        mode === 'completo'
          ? 'Modo Demo completa activado'
          : 'Modo Solo Campus y Operaciones activado',
      );
    }
  };

  const handleNavigate = (target: PageId) => {
    const allowed = isPageAllowed(role, target, edition)
      ? target
      : defaultPageForRole(role);
    if (allowed === 'home') {
      setSource(role === 'director' ? 'director' : data.officialSource);
    }
    if (allowed === 'tickets' && role === 'director') {
      setTicketView('queue');
    }
    if (allowed === 'documents') {
      setDocPreset({ doc: 'Todos', terms: 'Todos', nonce: Date.now() });
    }
    setNavOrigin(null);
    setPage(allowed);
    if (allowed === 'students') setStudentTab('ni');
    setPageIdx(0);
    setQuery('');
    setAttFilter('Todos');
    setTicketFilters(EMPTY_TICKET_FILTERS);
    window.scrollTo(0, 0);
  };

  const originLabelForCurrentPage = (): string => {
    if (page === 'home') {
      return role === 'director'
        ? 'Mi campus'
        : role === 'operations'
          ? 'Operaciones'
          : 'Inicio ejecutivo';
    }
    if (page === 'risks') return 'Radar de riesgos';
    if (page === 'productivity') return 'Productividad';
    return 'Vista anterior';
  };

  const handleRouteAttendance = (
    nextAttFilter: AttendanceQuickFilter = 'Todos',
    nextSrc: AttendanceSource = 'director',
    search = '',
    extraFilter?: Partial<Filters>,
  ) => {
    if (page !== 'attendance') {
      setNavOrigin({
        fromPage: page,
        label: originLabelForCurrentPage(),
        detail: `${nextAttFilter} · ${ev}`,
      });
    }
    if (extraFilter) {
      setFilters((prev) => ({ ...prev, ...extraFilter }));
    }
    setPage('attendance');
    setAttFilter(nextAttFilter);
    setSource(nextSrc);
    setQuery(search);
    setPageIdx(0);
    if (search) setFocusSearchTrigger((n) => n + 1);
    window.scrollTo(0, 0);
  };

  const handleDrillStudents = (
    nextAttFilter: AttendanceQuickFilter,
    extraFilter?: Partial<Filters>,
  ) => {
    setNavOrigin({
      fromPage: page,
      label: originLabelForCurrentPage(),
      detail: `${nextAttFilter}${extraFilter?.campus?.length ? ` · ${extraFilter.campus[0]}` : ''}`,
    });
    if (extraFilter) {
      setFilters((prev) => ({ ...prev, ...extraFilter }));
    }
    setPage('students');
    setStudentTab('ni');
    setAttFilter(nextAttFilter);
    setQuery('');
    setPageIdx(0);
    window.scrollTo(0, 0);
  };

  const handleOpenRecompra = () => {
    if (isPageAllowed(role, 'students', edition)) {
      setNavOrigin({
        fromPage: page,
        label: originLabelForCurrentPage(),
        detail: 'Directorio Recompra (RI)',
      });
      setPage('students');
      setStudentTab('ri');
      setPageIdx(0);
      setQuery('');
      window.scrollTo(0, 0);
    } else {
      setModal({ type: 'recompraList' });
    }
  };

  const handleShareRoom = async () => {
    const url = new URL(window.location.href);
    url.hash = roomId;
    try {
      await navigator.clipboard.writeText(url.href);
      showToast('Enlace de esta sala copiado');
    } catch {
      setModal({ type: 'shareRoom', url: url.href });
    }
  };

  // Filtered datasets (NI operational base strictly isolated from Recompra RI)
  const filteredActiveRows = useMemo(
    () => getFilteredRecords(data.records, role, filters, false),
    [data.records, role, filters],
  );
  const filteredWithAbsentRows = useMemo(
    () => getFilteredRecords(data.records, role, filters, true),
    [data.records, role, filters],
  );
  const filteredRecompraRows = useMemo(
    () => getFilteredRecompraRecords(data.records, role, filters, false),
    [data.records, role, filters],
  );
  const scopedTickets = useMemo(
    () => getTicketScope(data.tickets, role),
    [data.tickets, role],
  );
  const navBadges = useMemo(
    () => computeNavBadges(data, role, ev, teamAdvisor),
    [data, role, ev, teamAdvisor],
  );

  // Operational write handlers (V0.8: opportunity-keyed everywhere!)
  const handleMarkStudent = async (
    oppOrId: string,
    val: 'Sí' | 'No',
    fromStudent = false,
  ) => {
    const r = findStudentByKey(getScopedRecords(data.records, role), oppOrId);
    if (!r) return;
    if (r.recompra) {
      showToast('Alumno de Recompra (RI): solo informativo, no aplica registro de asistencia');
      return;
    }
    if (r.status === 'Baja') {
      showToast('Alumno dado de baja: requiere revisión.');
      return;
    }
    if (role === 'director' && !isCampusModuleActive(data.campusModules, 'attendance', role)) {
      const gate = evaluateCampusModule(data.campusModules, 'attendance');
      showToast(
        gate.status === 'Programado'
          ? `Captura de asistencia habilitada el ${gate.shortDateLabel}`
          : 'Módulo de asistencia deshabilitado por Administración',
      );
      return;
    }
    if (!isEligibleForCapture(data.calendarRules, r, ev, role, undefined, data.campusModules)) {
      showToast('Captura no disponible: ' + scheduleStatus(data.calendarRules, r, ev));
      return;
    }
    const cur = r.att[ev]?.director || 'Pendiente';
    if (cur === val) {
      showToast('El valor ya estaba registrado');
      return;
    }
    if (cur === 'Sí' && val === 'No') {
      setModal({ type: 'justify', id: r.opp, value: 'No', fromStudent });
      return;
    }
    const log: AttendanceLog = {
      date: formatDateMX(new Date()),
      user: actorName(role, teamAdvisor),
      id: r.id,
      opp: r.opp,
      campus: r.campus,
      event: ev,
      source: 'director',
      old: cur,
      value: val,
      reason: 'Captura individual',
      batch: null,
    };
    const rev = await commitRoom('attendance', { logs: [log], batch: null, reverse: null });
    if (rev !== null) {
      showToast(`Asistencia guardada · ${r.id} (${r.opp.slice(-6)})`);
    }
  };

  const handleConfirmJustify = async (
    oppOrId: string,
    reason: string,
    fromStudent: boolean,
  ) => {
    const r = findStudentByKey(getScopedRecords(data.records, role), oppOrId);
    if (!r || !isEligibleForCapture(data.calendarRules, r, ev, role, undefined, data.campusModules)) {
      showToast('Captura no disponible');
      return;
    }
    const cur = r.att[ev]?.director || 'Pendiente';
    const log: AttendanceLog = {
      date: formatDateMX(new Date()),
      user: actorName(role, teamAdvisor),
      id: r.id,
      opp: r.opp,
      campus: r.campus,
      event: ev,
      source: 'director',
      old: cur,
      value: 'No',
      reason,
      batch: null,
    };
    const rev = await commitRoom('attendance', { logs: [log], batch: null, reverse: null });
    if (rev !== null) {
      setModal(fromStudent ? { type: 'student', id: r.opp } : null);
      showToast('Cambio registrado en auditoría');
    }
  };

  const handleApplyBulk = async (
    src: 'director' | 'bio',
    eventName: string,
    validOpps: string[],
  ) => {
    if (src === 'bio' && role !== 'admin') return;
    if (role === 'director' && !isCampusModuleActive(data.campusModules, 'attendance', role)) {
      const gate = evaluateCampusModule(data.campusModules, 'attendance');
      showToast(
        gate.status === 'Programado'
          ? `Captura de asistencia habilitada el ${gate.shortDateLabel}`
          : 'Módulo de asistencia deshabilitado por Administración',
      );
      return;
    }
    if (!validOpps.length) {
      showToast('No hay registros nuevos');
      return;
    }
    const batchId = 'LOTE-' + (data.batches.length + 1);
    const nowStr = formatDateMX(new Date());
    const userLabel = actorName(role, teamAdvisor);
    const scoped = getScopedRecords(data.records, role);
    const logs: AttendanceLog[] = [];
    const changes: AttendanceBatch['changes'] = [];

    for (const key of validOpps) {
      const r = findStudentByKey(scoped, key);
      if (!r || !isEligibleForCapture(data.calendarRules, r, eventName, role, undefined, data.campusModules)) continue;
      const old = r.att[eventName]?.[src] || 'Pendiente';
      if (old === 'Sí') continue;
      logs.push({
        date: nowStr,
        user: userLabel,
        id: r.id,
        opp: r.opp,
        campus: r.campus,
        event: eventName,
        source: src,
        old,
        value: 'Sí',
        reason: 'Carga masiva',
        batch: batchId,
      });
      changes.push({ id: r.id, opp: r.opp, old });
    }

    if (!logs.length) {
      showToast('No hay registros elegibles nuevos');
      return;
    }

    const batch: AttendanceBatch = {
      id: batchId,
      event: eventName,
      s: src,
      changes,
      reversed: false,
    };

    const rev = await commitRoom('attendance', { logs, batch, reverse: null });
    if (rev !== null) {
      setModal(null);
      showToast(`${changes.length} asistencias guardadas · ${batchId}`);
    }
  };

  const handleReverseBatch = async (batchId: string) => {
    const b = data.batches.find((x) => x.id === batchId);
    if (!b || b.reversed || role === 'director' || (b.s === 'bio' && role !== 'admin')) return;
    const nowStr = formatDateMX(new Date());
    const userLabel = actorName(role, teamAdvisor);
    const logs: AttendanceLog[] = [];

    for (const ch of b.changes) {
      const r = ch.opp
        ? data.records.find((x) => x.opp === ch.opp)
        : data.records.find((x) => x.id === ch.id);
      const latest = data.logs.find(
        (l) =>
          (ch.opp && l.opp ? l.opp === ch.opp : l.id === ch.id) &&
          l.event === b.event &&
          l.source === b.s,
      );
      if (r && latest?.batch === b.id && r.att[b.event]?.[b.s] !== ch.old) {
        logs.push({
          date: nowStr,
          user: userLabel,
          id: r.id,
          opp: r.opp,
          campus: r.campus,
          event: b.event,
          source: b.s,
          old: r.att[b.event][b.s],
          value: ch.old,
          reason: 'Reversión ' + batchId,
          batch: null,
        });
      }
    }

    const rev = await commitRoom('attendance', { logs, batch: null, reverse: batchId });
    if (rev !== null) {
      showToast(`${logs.length} registros revertidos; se conservaron cambios posteriores`);
    }
  };

  const handleSendCampusNotice = async (opp: string, text: string): Promise<boolean> => {
    if (role !== 'director') return false;
    const r = getScopedRecords(data.records, role).find((x) => x.opp === opp && !x.absent);
    if (!r || r.recompra) return false;
    const old = data.teamTasks[opp];
    const wasClosed = old?.state === 'Cerrada';
    const isRemoteConfirmed = roomStatus === 'connected';
    const fields = {
      student: r.id,
      name: r.name,
      campus: r.campus,
      owner: old ? old.owner : advisorFor(r.advisor, data.teamUsers),
      routingSource: old?.routingSource ?? r.advisor ?? '',
      state: (old?.state === 'En gestión' ? 'En gestión' : 'Pendiente') as TeamTaskState,
      deliveryConfirmed: isRemoteConfirmed,
      deliveryMode: isRemoteConfirmed ? 'remote' : 'local',
    };
    const event: TeamTaskEvent = {
      kind: 'Aviso de campus',
      text,
      internal: false,
      actor: actorName(role, teamAdvisor),
      at: new Date().toISOString(),
    };
    const rev = await commitRoom('task', { opp, fields, events: [event] });
    if (rev !== null) {
      const folio = old ? old.folio : nextTaskFolio(data.teamTasks, rev);
      setModal(null);
      showToast(
        wasClosed
          ? `Aviso reabierto y enviado a Postventa · ${folio}`
          : isRemoteConfirmed
            ? `Aviso enviado y recibido por Postventa · ${folio}`
            : `Aviso guardado en este navegador · ${folio}`,
      );
      return true;
    }
    return false;
  };

  const handleCloseNotice = async (opp: string, reason = ''): Promise<boolean> => {
    const task = data.teamTasks[opp];
    if (!task || task.state === 'Cerrada') return false;
    if (role === 'operations' || role === 'banner') return false;
    if (role === 'director') {
      const r = getScopedRecords(data.records, role).find((x) => x.opp === opp);
      if (!r) return false;
    }
    if (role === 'advisor' && task.owner !== teamAdvisor) return false;
    const nowIso = new Date().toISOString();
    const who = actorName(role, teamAdvisor);
    const closeReason =
      reason.trim() ||
      (role === 'director'
        ? 'Confirmado y cerrado por Dirección de plantel.'
        : 'Seguimiento concluido y cerrado por Postventa.');
    const fields: Record<string, unknown> = {
      owner: task.owner,
      state: 'Cerrada',
      closedAt: nowIso,
      closedBy: who,
      closeReason,
      closedCount: (task.closedCount ?? 0) + 1,
    };
    const event: TeamTaskEvent = {
      kind: 'Cierre de aviso',
      text: closeReason,
      internal: false,
      actor: who,
      at: nowIso,
    };
    const rev = await commitRoom('task', { opp, fields, events: [event] });
    if (rev !== null) {
      setModal(null);
      showToast(`Aviso cerrado y guardado en histórico · ${task.folio}`);
      return true;
    }
    return false;
  };

  const handleSaveTask = async (
    opp: string,
    owner: string,
    nextState: TeamTaskState,
    reply: string,
    internal = false,
    nextPvStatus?: PostventaStatus,
  ) => {
    const task = data.teamTasks[opp];
    if (!task) return;
    if (role === 'advisor' && task.owner !== teamAdvisor) return;
    if (
      owner !== task.owner &&
      !canReassignTask(role, teamAdvisor, owner, data.teams, data.teamUsers)
    ) {
      showToast('Solo puedes reasignar casos dentro de tu equipo');
      return;
    }
    const events: TeamTaskEvent[] = [];
    const nowIso = new Date().toISOString();
    const who = actorName(role, teamAdvisor);
    const closingNow = nextState === 'Cerrada' && task.state !== 'Cerrada';
    const reopeningNow = task.state === 'Cerrada' && nextState !== 'Cerrada';
    const closeReason =
      closingNow
        ? (!internal && reply ? reply : 'Seguimiento concluido y cerrado por Postventa.')
        : '';

    if (owner !== task.owner) {
      events.push({
        kind: 'Reasignación',
        text: `${task.owner || 'Sin asignar'} → ${owner || 'Sin asignar'}`,
        internal: true,
        actor: who,
        at: nowIso,
      });
    }
    if (closingNow) {
      if (reply && internal) {
        events.push({
          kind: 'Nota interna',
          text: reply,
          internal: true,
          actor: who,
          at: nowIso,
        });
      }
      events.push({
        kind: 'Cierre de aviso',
        text: closeReason,
        internal: false,
        actor: who,
        at: nowIso,
      });
    } else if (reopeningNow) {
      events.push({
        kind: 'Reapertura de aviso',
        text: !internal && reply ? reply : `Reabierto en estado ${nextState}.`,
        internal: false,
        actor: who,
        at: nowIso,
      });
      if (reply && internal) {
        events.push({
          kind: 'Nota interna',
          text: reply,
          internal: true,
          actor: who,
          at: nowIso,
        });
      }
    } else {
      if (nextState !== task.state) {
        events.push({
          kind: 'Cambio de estado',
          text: nextState,
          internal: false,
          actor: who,
          at: nowIso,
        });
      }
      if (reply) {
        events.push({
          kind: internal ? 'Nota interna' : 'Respuesta a campus',
          text: reply,
          internal,
          actor: who,
          at: nowIso,
        });
      }
    }

    if (!events.length && !nextPvStatus) {
      showToast('Sin cambios para guardar');
      return;
    }

    if (events.length > 0) {
      const fields: Record<string, unknown> = {
        owner,
        state: nextState,
        ...(owner !== task.owner ? { routingSource: '' } : {}),
        ...(closingNow
          ? {
              closedAt: nowIso,
              closedBy: who,
              closeReason,
              closedCount: (task.closedCount ?? 0) + 1,
            }
          : {}),
      };
      const rev = await commitRoom('task', { opp, fields, events });
      if (rev === null) return;
    }

    if (nextPvStatus) {
      await commitRoom('settings', {
        op: 'pvStatus',
        opp,
        status: nextPvStatus,
        at: nowIso,
      });
    }

    setModal(null);
    showToast(
      closingNow
        ? `Aviso cerrado y guardado en histórico · ${task.folio}`
        : reopeningNow
          ? `Aviso reabierto · ${task.folio}`
          : 'Tarea actualizada',
    );
  };

  const handleUpdatePvStatus = async (opp: string, status: PostventaStatus) => {
    if (!canSeeAdvisorIdentity(role)) return;
    const rev = await commitRoom('settings', {
      op: 'pvStatus',
      opp,
      status,
      at: new Date().toISOString(),
    });
    if (rev !== null) showToast(`Estatus Postventa actualizado a ${status}`);
  };

  const handleSetDirectorContact = async (opp: string, value: DirectorContactStatus) => {
    if (role !== 'director' && role !== 'admin' && role !== 'supervisor') return;
    const r = getScopedRecords(data.records, role).find((x) => x.opp === opp && !x.absent);
    if (!r || r.recompra) return;
    const rev = await commitRoom('settings', {
      op: 'directorContact',
      opp: r.opp,
      value,
      who: actorName(role, teamAdvisor),
      at: new Date().toISOString(),
    });
    if (rev !== null) {
      showToast(`Contacto Director: ${value}`);
    }
  };

  const handleCreateAdvisor = async (
    name: string,
    src: string,
    team?: string,
    userRole: 'advisor' | 'team_leader' = 'advisor',
  ) => {
    if (role !== 'admin' && role !== 'supervisor') return;
    const rev = await commitRoom('advisor', {
      name,
      source: src,
      team: team || data.teams[0]?.name || 'Equipo Norte-Centro',
      role: userRole,
      active: true,
      at: new Date().toISOString(),
    });
    if (rev !== null) {
      setModal(null);
      showToast(
        userRole === 'team_leader'
          ? 'Team Leader dado de alta · disponible en selector de perfiles'
          : 'Asesor dado de alta · bandeja disponible',
      );
    }
  };

  const handleToggleAdvisor = async (name: string, active: boolean) => {
    if (role !== 'admin' && role !== 'supervisor') return;
    const rev = await commitRoom('advisor', {
      op: 'toggle',
      name,
      active,
      at: new Date().toISOString(),
    });
    if (rev !== null) {
      showToast(
        active
          ? `${name} reactivado en Postventa`
          : `${name} dado de baja; sus tareas abiertas regresaron a Sin asignar`,
      );
    }
  };

  const handleAddCatalogItem = async (
    category: keyof CatalogStore,
    label: string,
    aliases: string[],
  ) => {
    if (role !== 'admin') return;
    const id = `${category.slice(0, 3)}-${Date.now().toString(36)}`;
    const rev = await commitRoom('catalog', {
      op: 'upsertItem',
      category,
      id,
      label,
      aliases,
      active: true,
    });
    if (rev !== null) {
      showToast(`Catálogo actualizado · ${label}`);
    }
  };

  const handleCreateTicket = async (
    oppOrId: string,
    type: string,
    priority: 'Normal' | 'Alta' | 'Crítica',
    note: string,
    evidence: string,
  ) => {
    if (role === 'banner' || role === 'operations') return;
    const r = findStudentByKey(getScopedRecords(data.records, role), oppOrId);
    if (!r) return;
    if (r.recompra) {
      showToast('Alumno de Recompra (RI): solo informativo, no aplica para tickets Banner');
      return;
    }
    const nowIso = new Date().toISOString();
    const dateStr = formatDateMX(nowIso);
    const id = 'UTC-' + String(data.ticketSeq + 1).padStart(3, '0');
    const ticket: Ticket = {
      id,
      student: r.id,
      opp: r.opp,
      campus: r.campus,
      type,
      status: 'Pendiente',
      note,
      priority,
      owner: 'Equipo Banner',
      assignee: 'Sin asignar',
      date: dateStr,
      createdAt: nowIso,
      updatedAt: nowIso,
      response: '',
      thread: [
        {
          who: actorName(role, teamAdvisor),
          date: dateStr,
          text: note,
          action: 'Solicitud creada',
          evidence: evidence || undefined,
        },
      ],
      transitions: [{ at: nowIso, status: 'Pendiente' }],
      seedTiming: false,
    };
    const rev = await commitRoom('ticket', { op: 'create', ticket });
    if (rev !== null) {
      setModal(null);
      setTicketView('queue');
      setPage('tickets');
      showToast(`Incidencia creada · ${id}`);
    }
  };

  const handleReplyTicket = async (
    id: string,
    action: string,
    note: string,
    evidence: string,
  ) => {
    const rev = await commitRoom('ticket', {
      op: 'reply',
      id,
      action,
      note,
      evidence,
      who: actorName(role, teamAdvisor),
      isOps: role !== 'director',
      updatedAt: new Date().toISOString(),
    });
    if (rev !== null) {
      showToast(`Respuesta registrada · ${id}`);
    }
  };

  const handleAssignTicket = async (id: string, assignee: string) => {
    if (role === 'director') return;
    const rev = await commitRoom('ticket', {
      op: 'assign',
      id,
      assignee,
      who: actorName(role, teamAdvisor),
      updatedAt: new Date().toISOString(),
    });
    if (rev !== null) showToast('Responsable actualizado');
  };

  const handleSaveStudentNote = async (
    oppOrId: string,
    text: string,
    internal = false,
  ) => {
    const r = findStudentByKey(getScopedRecords(data.records, role), oppOrId);
    if (!r) return;
    const rev = await commitRoom('note', {
      opp: r.opp,
      campus: r.campus,
      who: actorName(role, teamAdvisor),
      text,
      internal,
      date: new Date().toISOString(),
    });
    if (rev !== null) showToast(internal ? 'Nota interna guardada' : 'Anotación guardada');
  };

  const handleSaveCalendarRule = async (rule: CalendarRule) => {
    if (role !== 'admin') return;
    const rev = await commitRoom('calendar', {
      op: 'upsertRule',
      rule,
      at: new Date().toISOString(),
    });
    if (rev !== null) {
      setModal(null);
      showToast('Ventana guardada');
    }
  };

  const handleCreateEvent = async (name: string) => {
    if (role !== 'admin') return;
    const rev = await commitRoom('calendar', { op: 'addEvent', name });
    if (rev !== null) {
      setEv(name);
      setModal({ type: 'calendarRule' });
      showToast(`Evento creado · ${name}`);
    }
  };

  // Chunked operational Salesforce cut application with atomic activation & retry
  const runChunkedCutUpload = async (params: {
    rows: Array<Record<string, unknown>>;
    cut: ReturnType<typeof buildCutCommitPayload>['cut'];
    scope: 'full' | 'partial';
    uploadId?: string;
    startFromChunk?: number;
  }) => {
    if (datasetMode === 'scale90d') {
      const nextRev = revRef.current + 1;
      setData((prev) =>
        applyRoomEvent(prev, {
          kind: 'cut',
          body: { rows: params.rows, cut: params.cut, reverse: null },
          rev: nextRev,
        }),
      );
      revRef.current = nextRev;
      setCutProgress(null);
      setModal(null);
      showToast(`Corte aplicado en memoria · ${params.cut.id}`);
      return;
    }
    if (busyRef.current) {
      showToast('Espera la sincronización en curso e intenta de nuevo');
      return;
    }
    busyRef.current = true;
    try {
      const res = await postChunkedCut({
        roomId,
        startRev: revRef.current,
        rows: params.rows,
        cut: params.cut,
        scope: params.scope,
        uploadId: params.uploadId,
        startFromChunk: params.startFromChunk,
        onProgress: setCutProgress,
      });
      if (!res.ok) {
        failedCutRetryRef.current = {
          rows: params.rows,
          cut: params.cut,
          scope: params.scope,
          uploadId: res.uploadId,
          failedChunkIndex: res.failedChunkIndex,
        };
        if (res.rev > revRef.current) {
          // Catch up local state with any staged chunks already persisted
          const { events: incoming } = await fetchRoomEvents(roomId, revRef.current);
          if (incoming.length > 0) {
            setData((prev) => {
              let next = prev;
              for (const item of incoming) {
                if (item.rev > revRef.current) {
                  next = applyRoomEvent(next, item);
                  revRef.current = item.rev;
                }
              }
              return next;
            });
          }
        }
        showToast(res.error);
        return;
      }

      failedCutRetryRef.current = null;
      // Replay committed events from server/local store so state matches exact persisted version
      const { events: incoming, mode } = await fetchRoomEvents(roomId, revRef.current);
      if (incoming.length > 0) {
        setData((prev) => {
          let next = prev;
          for (const item of incoming) {
            if (item.rev > revRef.current) {
              next = applyRoomEvent(next, item);
              revRef.current = item.rev;
            }
          }
          return next;
        });
      }
      setRoomStatus(mode === 'local' ? 'local' : 'connected');
      setCutProgress(null);
      setModal(null);
      showToast(
        `Corte aplicado · ${params.cut.id} (${res.chunkCount} lote${res.chunkCount === 1 ? '' : 's'})`,
      );
    } catch {
      showToast('Error de red durante la carga del corte; el corte anterior sigue intacto');
    } finally {
      busyRef.current = false;
    }
  };

  const handleApplyCut = async (preview: CutDryRunResult) => {
    if (role !== 'admin' || preview.errors.length > 0) return;
    const payload = buildCutCommitPayload(preview, data, ev);
    await runChunkedCutUpload({
      rows: payload.rows,
      cut: payload.cut,
      scope: preview.full ? 'full' : 'partial',
    });
  };

  const handleRetryCut = async () => {
    const failed = failedCutRetryRef.current;
    if (!failed) return;
    await runChunkedCutUpload({
      rows: failed.rows,
      cut: failed.cut,
      scope: failed.scope,
      uploadId: failed.uploadId,
      startFromChunk: failed.failedChunkIndex,
    });
  };

  const handleReverseCut = async (cutId: string) => {
    if (role !== 'admin') return;
    const payload = buildReverseCutPayload(cutId, data);
    if (!payload) return;
    const rev = await commitRoom('cut', {
      rows: payload.rows,
      cut: null,
      reverse: payload.reverse,
    });
    if (rev !== null) {
      setModal(null);
      showToast(
        `${payload.restored} restaurados; ${payload.skipped} cambios posteriores conservados`,
      );
    }
  };

  const handleOfficialSourceChange = async (val: OfficialSource) => {
    if (role !== 'admin') return;
    const rev = await commitRoom('settings', { op: 'officialSource', value: val });
    if (rev !== null) {
      setSource(val);
      showToast('Fuente oficial actualizada');
    }
  };

  const handleCreateUser = async (email: string, campusesList: string[]) => {
    if (role !== 'admin') return;
    const rev = await commitRoom('settings', {
      op: 'addUser',
      user: { email, campus: campusesList.join(', '), active: true },
    });
    if (rev !== null) {
      setModal(null);
      showToast('Cuenta simulada creada; no se envió ningún correo');
    }
  };

  const handleToggleUser = async (email: string, active: boolean) => {
    if (role !== 'admin') return;
    const rev = await commitRoom('settings', { op: 'toggleUser', email, active });
    if (rev !== null) showToast('Usuario actualizado');
  };

  const handleCreateCampus = async (name: string, zone: ZoneName) => {
    if (role !== 'admin') return;
    const rev = await commitRoom('settings', {
      op: 'addCampus',
      name,
      zone,
      at: new Date().toISOString(),
    });
    if (rev !== null) {
      setModal(null);
      showToast(`Campus agregado · ${name}`);
    }
  };

  const handleSaveCampusModules = async (
    modules: Record<CampusModuleId, { mode: CampusModuleMode; enableFrom: string }>,
  ) => {
    if (role !== 'admin') return;
    const rev = await commitRoom('settings', {
      op: 'campusModules',
      modules,
      who: actorName(role, teamAdvisor),
      at: new Date().toISOString(),
    });
    if (rev !== null) {
      const attEval = evaluateCampusModule(
        {
          ...data.campusModules,
          attendance: { ...data.campusModules.attendance, ...modules.attendance },
        },
        'attendance',
      );
      showToast(
        attEval.status === 'Programado'
          ? `Etapas guardadas · Asistencia habilita el ${attEval.shortDateLabel}`
          : attEval.status === 'Oculto'
            ? 'Etapas guardadas · Asistencia oculta para campus'
            : 'Etapas y módulos para campus actualizados',
      );
    }
  };

  // CSV Export helpers (V0.8: include Oportunidad, NEVER leak Asesor for Director/Operations)
  const exportCurrentStudents = () => {
    const includeAdvisor = canSeeAdvisorIdentity(role);
    const list =
      page === 'students' || page === 'attendance'
        ? filteredActiveRows.filter((r) =>
            studentMatchesFilters(r, ev, source, attFilter, query),
          )
        : filteredActiveRows;
    const headers = [
      'Oportunidad',
      'Matrícula',
      'Alumno',
      'Campus',
      'Zona',
      'Periodo',
      'Estatus',
      'Estatus documentos',
      'Términos y condiciones',
      'Evento',
      'Director',
      'Biométrico',
      'Comparación',
      ...(includeAdvisor ? ['Asesor'] : []),
    ];
    downloadCsvFile(
      [
        headers,
        ...list.map((r) => [
          r.opp,
          r.id,
          r.name,
          r.campus,
          r.zone,
          r.period,
          r.status,
          r.docStatus,
          formatTermsAcceptedLabel(r.termsAccepted),
          ev,
          r.att[ev]?.director || 'Pendiente',
          r.att[ev]?.bio || 'Pendiente',
          compareAttendance(r, ev),
          ...(includeAdvisor ? [r.advisor] : []),
        ]),
      ],
      'UTC_demo_filtrado.csv',
      csvEncode,
    );
    showToast('CSV de demostración generado');
  };

  const exportDocumentsCsv = (list: StudentRecord[]) => {
    downloadCsvFile(
      [
        [
          'Oportunidad',
          'Matrícula',
          'Alumno',
          'Campus',
          'Zona',
          'Programa',
          'Nivel',
          'Turno',
          'Periodo',
          'Inscripción',
          'Estatus documentos',
          'Términos y condiciones',
        ],
        ...list.map((r) => [
          r.opp,
          r.id,
          r.name,
          r.campus,
          r.zone,
          r.program,
          r.level,
          r.turn,
          r.period,
          r.status,
          r.docStatus,
          formatTermsAcceptedLabel(r.termsAccepted),
        ]),
      ],
      'UTC_documentos_TyC.csv',
      csvEncode,
    );
    showToast('CSV de Documentos y TyC generado');
  };

  const exportTicketsCsv = (list: Ticket[]) => {
    downloadCsvFile(
      [
        [
          'Folio',
          'Oportunidad',
          'Matrícula',
          'Plantel',
          'Tipo',
          'Prioridad',
          'Estatus',
          'Fecha solicitud',
          'Última actualización',
          'Solicitud',
          'Retro operativa',
        ],
        ...list.map((t) => [
          t.id,
          t.opp || '',
          t.student,
          t.campus,
          t.type,
          t.priority,
          t.status,
          formatDateMX(t.createdAt),
          formatDateMX(t.updatedAt),
          t.note,
          t.response,
        ]),
      ],
      'UTC_incidencias_demo.csv',
      csvEncode,
    );
    showToast('CSV de incidencias generado');
  };

  const exportRiskCsv = (list: StudentRecord[]) => {
    downloadCsvFile(
      [
        ['Oportunidad', 'Matrícula', 'Campus', 'Estatus', 'Director', 'Biométrico'],
        ...list.map((r) => [
          r.opp,
          r.id,
          r.campus,
          r.status,
          r.att[ev]?.director || 'Pendiente',
          r.att[ev]?.bio || 'Pendiente',
        ]),
      ],
      'UTC_riesgos_demo.csv',
      csvEncode,
    );
    showToast('CSV de riesgos generado');
  };

  const exportRecompraStudents = () => {
    downloadCsvFile(
      [
        [
          'Oportunidad',
          'Matrícula',
          'Alumno',
          'Campus',
          'Zona',
          'Programa',
          'Nivel',
          'Turno',
          'Periodo',
          'Estatus corte',
          'Recompra',
        ],
        ...filteredRecompraRows.map((r) => [
          r.opp,
          r.id,
          r.name,
          r.campus,
          r.zone,
          r.program,
          r.level,
          r.turn,
          r.period,
          r.status,
          formatRecompraLabel(r.recompra),
        ]),
      ],
      'UTC_recompra_RI.csv',
      csvEncode,
    );
    showToast('CSV de Recompra (RI) generado');
  };

  const downloadTemplateCsv = () => {
    const niSamples = data.records.filter((r) => !r.recompra).slice(0, 2);
    const riSamples = data.records.filter((r) => r.recompra).slice(0, 2);
    const samples = [...niSamples, ...riSamples];
    downloadCsvFile(
      [
        ALL_IMPORT_FIELDS.map((k) => IMPORT_LABELS[k]),
        ...samples.map((r) =>
          ALL_IMPORT_FIELDS.map((k) =>
            k === 'recompra'
              ? formatRecompraLabel(r.recompra)
              : k === 'termsAccepted'
                ? formatTermsAcceptedLabel(r.termsAccepted)
                : r[k],
          ),
        ),
      ],
      'UTC_plantilla_demo.csv',
      csvEncode,
    );
    showToast('Plantilla CSV descargada (incluye Documentos, TyC y Recompra)');
  };

  const activePage =
    isPageAllowed(role, page, edition) &&
    isCampusPageVisible(data.campusModules, page, role)
      ? page
      : defaultPageForRole(role);

  const activeCampusModuleId =
    role === 'director' ? PAGE_TO_CAMPUS_MODULE[activePage] : undefined;
  const activeCampusModuleGate =
    activeCampusModuleId && activeCampusModuleId !== 'attendance'
      ? evaluateCampusModule(data.campusModules, activeCampusModuleId)
      : null;
  const showGenericCampusGate = Boolean(
    activeCampusModuleGate && !activeCampusModuleGate.enabled,
  );

  return (
    <Layout
      role={role}
      teamAdvisor={teamAdvisor}
      roster={roster}
      teamLeaders={teamLeaders}
      edition={edition}
      datasetMode={datasetMode}
      page={activePage}
      sidebarFolded={sidebarFolded}
      mobileMenuOpen={mobileMenuOpen}
      roomStatus={roomStatus}
      toastMessage={toastMessage}
      navBadges={navBadges}
      campusModules={data.campusModules}
      onNavigate={handleNavigate}
      onRoleChange={handleRoleChange}
      onEditionChange={handleEditionChange}
      onDatasetModeChange={handleDatasetModeChange}
      onToggleSidebar={() => {
        const next = !sidebarFolded;
        setSidebarFolded(next);
        window.localStorage.setItem('utc-menu-folded', String(next));
      }}
      onToggleMobileMenu={setMobileMenuOpen}
      onShareRoom={handleShareRoom}
    >
      {navOrigin && activePage !== navOrigin.fromPage && (
        <ReturnContextBanner
          originLabel={navOrigin.label}
          detail={navOrigin.detail}
          onReturn={() => {
            const backTo = navOrigin.fromPage;
            setNavOrigin(null);
            setPage(backTo);
            setFilters(EMPTY_FILTERS);
            setAttFilter('Todos');
            setQuery('');
            window.scrollTo(0, 0);
          }}
          onDismiss={() => setNavOrigin(null)}
        />
      )}

      {showGenericCampusGate && activeCampusModuleGate && (
        <CampusModuleGate
          moduleLabel={activeCampusModuleGate.label}
          phaseLabel={activeCampusModuleGate.phaseLabel}
          shortDateLabel={activeCampusModuleGate.shortDateLabel}
          daysUntil={activeCampusModuleGate.daysUntil}
          description={`Este módulo se habilitará automáticamente el ${activeCampusModuleGate.shortDateLabel}. ${activeCampusModuleGate.description}`}
          primaryActionLabel="Volver a Mi campus"
          onPrimaryAction={() => handleNavigate('home')}
        />
      )}

      {activePage === 'home' && role === 'director' && (
        <DirectorHomeView
          rows={filteredActiveRows}
          recompraRows={filteredRecompraRows}
          ev={ev}
          events={data.events}
          filters={filters}
          campuses={data.campuses}
          calendarRules={data.calendarRules}
          pvDemoContact={data.pvDemoContact}
          teamTasks={data.teamTasks}
          tickets={scopedTickets}
          cutHistory={data.cutHistory}
          campusModules={data.campusModules}
          onEventChange={setEv}
          onFiltersChange={(f) => {
            setFilters(f);
            setPageIdx(0);
          }}
          onClearFilters={() => {
            setFilters(EMPTY_FILTERS);
            setPageIdx(0);
          }}
          onRouteAttendance={handleRouteAttendance}
          onOpenBulk={() => setModal({ type: 'bulk', source: 'director', event: ev })}
          onOpenDates={() => setModal({ type: 'campusDates' })}
          onOpenPostventa={(st = '', pendingOnly = false) => {
            setNavOrigin({
              fromPage: 'home',
              label: 'Mi campus',
              detail: pendingOnly
                ? 'Avisos pendientes'
                : st
                  ? `Postventa: ${st}`
                  : 'Avance postventa',
            });
            setPvSelected(st);
            setPvPending(pendingOnly);
            setPvPage(0);
            setPage('postventa');
            window.scrollTo(0, 0);
          }}
          onOpenDocuments={(preset) => {
            setNavOrigin({
              fromPage: 'home',
              label: 'Mi campus',
              detail:
                preset?.terms === 'Atencion'
                  ? 'Documentos / TyC pendientes'
                  : 'Documentos y TyC',
            });
            setDocPreset({
              doc: preset?.doc || 'Todos',
              terms: preset?.terms || 'Todos',
              nonce: Date.now(),
            });
            setPage('documents');
            window.scrollTo(0, 0);
          }}
          onOpenRecompra={handleOpenRecompra}
          onOpenStudent={(opp) => setModal({ type: 'student', id: opp })}
          onMarkStudent={(opp, val) => handleMarkStudent(opp, val, false)}
          onNewTicket={() => setModal({ type: 'newTicket' })}
          onNavigate={handleNavigate}
          onExportCsv={exportCurrentStudents}
        />
      )}

      {activePage === 'home' && role === 'operations' && (
        <OperationsHomeView
          rows={filteredActiveRows}
          recompraCount={filteredRecompraRows.length}
          ev={ev}
          events={data.events}
          officialSource={data.officialSource}
          filters={filters}
          campuses={data.campuses}
          goals={data.goals}
          cutHistory={data.cutHistory}
          pvDemoContact={data.pvDemoContact}
          onEventChange={setEv}
          onFiltersChange={setFilters}
          onClearFilters={() => setFilters(EMPTY_FILTERS)}
          onSelectCampus={(campus) => setFilters((prev) => ({ ...prev, campus: [campus] }))}
          onOpenRecompra={handleOpenRecompra}
          onExportCsv={exportCurrentStudents}
        />
      )}

      {activePage === 'home' && (role === 'admin' || role === 'supervisor') && (
        <ExecutiveHomeView
          role={role}
          rows={filteredActiveRows}
          recompraCount={filteredRecompraRows.length}
          ev={ev}
          events={data.events}
          officialSource={data.officialSource}
          filters={filters}
          campuses={data.campuses}
          goals={data.goals}
          cutHistory={data.cutHistory}
          teamTasks={data.teamTasks}
          pvDemoContact={data.pvDemoContact}
          sortDir={sortDir}
          onEventChange={setEv}
          onFiltersChange={setFilters}
          onClearFilters={() => setFilters(EMPTY_FILTERS)}
          onToggleSort={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
          onRouteAttendance={handleRouteAttendance}
          onDrillStudents={handleDrillStudents}
          onOpenStudent={(opp) => setModal({ type: 'student', id: opp })}
          onOpenRecompra={handleOpenRecompra}
          onNavigate={handleNavigate}
          onExportCsv={exportCurrentStudents}
        />
      )}

      {activePage === 'attendance' && (
        <AttendanceView
          role={role}
          rows={filteredActiveRows}
          recompraRows={filteredRecompraRows}
          ev={ev}
          events={data.events}
          source={source}
          filters={filters}
          campuses={data.campuses}
          calendarRules={data.calendarRules}
          campusModules={data.campusModules}
          attFilter={attFilter}
          query={query}
          pageIdx={pageIdx}
          sortDir={sortDir}
          focusSearchTrigger={focusSearchTrigger}
          onEventChange={setEv}
          onSourceChange={setSource}
          onFiltersChange={(f) => {
            setFilters(f);
            setPageIdx(0);
          }}
          onClearFilters={() => {
            setFilters(EMPTY_FILTERS);
            setAttFilter('Todos');
            setQuery('');
            setPageIdx(0);
          }}
          onQueryChange={setQuery}
          onAttFilterChange={setAttFilter}
          onPageChange={setPageIdx}
          onToggleSort={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
          onMark={(opp, val) => handleMarkStudent(opp, val, false)}
          onOpenBulk={() => setModal({ type: 'bulk', source: 'director', event: ev })}
          onOpenBioImport={() => setModal({ type: 'bioEvent' })}
          onOpenDates={() => setModal({ type: 'campusDates' })}
          onOpenStudent={(opp) => setModal({ type: 'student', id: opp })}
          onNewTicket={(opp) => setModal({ type: 'newTicket', studentId: opp })}
          onDrillCampus={(campus, attF) =>
            handleDrillStudents(attF, { campus: [campus] })
          }
          onNavigate={handleNavigate}
        />
      )}

      {!showGenericCampusGate && activePage === 'documents' && (
        <DocumentsView
          role={role}
          rows={filteredActiveRows}
          filters={filters}
          campuses={data.campuses}
          teamTasks={data.teamTasks}
          initialFilter={docPreset}
          onFiltersChange={(f) => {
            setFilters(f);
            setPageIdx(0);
          }}
          onClearFilters={() => {
            setFilters(EMPTY_FILTERS);
            setPageIdx(0);
          }}
          onOpenStudent={(opp) => setModal({ type: 'student', id: opp })}
          onOpenPvCase={role === 'director' ? (opp) => setModal({ type: 'pvCase', opp }) : undefined}
          onExportCsv={exportDocumentsCsv}
        />
      )}

      {!showGenericCampusGate && activePage === 'students' && (
        <StudentsView
          role={role}
          rows={filteredActiveRows}
          recompraRows={filteredRecompraRows}
          studentTab={studentTab}
          ev={ev}
          source={source}
          filters={filters}
          campuses={data.campuses}
          goals={data.goals}
          cutHistory={data.cutHistory}
          pvDemoContact={data.pvDemoContact}
          teamTasks={data.teamTasks}
          attFilter={attFilter}
          query={query}
          pageIdx={pageIdx}
          onStudentTabChange={setStudentTab}
          onFiltersChange={(f) => {
            setFilters(f);
            setPageIdx(0);
          }}
          onClearFilters={() => {
            setFilters(EMPTY_FILTERS);
            setAttFilter('Todos');
            setQuery('');
            setPageIdx(0);
          }}
          onQueryChange={setQuery}
          onAttFilterChange={setAttFilter}
          onPageChange={setPageIdx}
          onOpenStudent={(opp) => setModal({ type: 'student', id: opp })}
          onExportCsv={exportCurrentStudents}
          onExportRecompraCsv={exportRecompraStudents}
        />
      )}

      {!showGenericCampusGate && activePage === 'postventa' && (
        <PostventaCampusView
          role={role}
          rows={filteredActiveRows}
          filters={filters}
          campuses={data.campuses}
          pvDemoContact={data.pvDemoContact}
          teamTasks={data.teamTasks}
          pvCampus={pvCampus}
          pvSelected={pvSelected}
          pvPending={pvPending}
          pvPage={pvPage}
          onFiltersChange={(f) => {
            setFilters(f);
            setPvPage(0);
          }}
          onClearFilters={() => {
            setFilters(EMPTY_FILTERS);
            setPvPage(0);
          }}
          onCampusChange={setPvCampus}
          onSelectStatus={(st, pending = false) => {
            setPvSelected(st);
            setPvPending(pending);
            setPvPage(0);
          }}
          onPageChange={setPvPage}
          onOpenStudent={(opp) => setModal({ type: 'student', id: opp })}
          onOpenCase={(opp, draftNote) => setModal({ type: 'pvCase', opp, draftNote })}
          onSetDirectorContact={handleSetDirectorContact}
          tickets={data.tickets}
          onNewTicket={(opp) => setModal({ type: 'newTicket', studentId: opp })}
          onOpenTicket={(ticketId) => setModal({ type: 'ticket', id: ticketId })}
        />
      )}

      {activePage === 'board' && (
        <TeamBoardView
          role={role}
          teamAdvisor={teamAdvisor}
          roster={roster}
          teamUsers={data.teamUsers}
          teams={data.teams}
          teamTasks={data.teamTasks}
          boardScope={boardScope}
          boardCampus={boardCampus}
          boardOwner={boardOwner}
          onBoardScopeChange={setBoardScope}
          onBoardCampusChange={setBoardCampus}
          onBoardOwnerChange={setBoardOwner}
          onManageTeam={() => setModal({ type: 'manageTeam' })}
          onSyncNow={syncRoom}
          onOpenTask={(opp) => {
            const t = data.teamTasks[opp];
            if (t) setModal({ type: 'task', opp, openedRevision: t.revision });
          }}
        />
      )}

      {!showGenericCampusGate && activePage === 'tickets' && (
        <TicketsView
          role={role}
          tickets={data.tickets}
          records={data.records}
          campuses={data.campuses}
          ticketView={ticketView}
          tf={ticketFilters}
          onViewChange={setTicketView}
          onFiltersChange={setTicketFilters}
          onResetFilters={() => setTicketFilters(EMPTY_TICKET_FILTERS)}
          onNewTicket={() => setModal({ type: 'newTicket' })}
          onOpenTicket={(id) => setModal({ type: 'ticket', id })}
          onExportTickets={exportTicketsCsv}
        />
      )}

      {activePage === 'sales' && (
        <SalesView
          role={role}
          rows={filteredActiveRows}
          ev={ev}
          officialSource={data.officialSource}
          filters={filters}
          campuses={data.campuses}
          onFiltersChange={setFilters}
          onClearFilters={() => setFilters(EMPTY_FILTERS)}
          onExportCsv={exportCurrentStudents}
        />
      )}

      {activePage === 'productivity' && (
        <ProductivityView
          role={role}
          teamActor={teamAdvisor}
          teamUsers={data.teamUsers}
          teams={data.teams}
          rows={filteredActiveRows}
          ev={ev}
          source={source}
          filters={filters}
          campuses={data.campuses}
          onFiltersChange={setFilters}
          onClearFilters={() => setFilters(EMPTY_FILTERS)}
          onDrillAdvisor={(advisor) =>
            handleRouteAttendance('Todos', data.officialSource, '', { advisor: [advisor] })
          }
        />
      )}

      {activePage === 'risks' && (
        <RisksView
          role={role}
          teamActor={teamAdvisor}
          teamUsers={data.teamUsers}
          teams={data.teams}
          rowsWithAbsent={filteredWithAbsentRows}
          ev={ev}
          events={data.events}
          source={source}
          filters={filters}
          campuses={data.campuses}
          calendarRules={data.calendarRules}
          tickets={scopedTickets}
          pvDemoContact={data.pvDemoContact}
          riskKey={riskKey}
          onEventChange={setEv}
          onSourceChange={setSource}
          onFiltersChange={setFilters}
          onClearFilters={() => setFilters(EMPTY_FILTERS)}
          onSelectRisk={setRiskKey}
          onOpenStudent={(opp) => setModal({ type: 'student', id: opp })}
          onOpenPvCase={(opp) => setModal({ type: 'pvCase', opp })}
          onOpenLateTickets={() => {
            setNavOrigin({
              fromPage: 'risks',
              label: 'Radar de riesgos',
              detail: 'Incidencias > 48 h',
            });
            setTicketFilters({
              ...EMPTY_TICKET_FILTERS,
              state: ['Abiertas'],
              area: 'Más de 48 h',
            });
            setTicketView('queue');
            setPage('tickets');
          }}
          onGoAttendance={() => handleRouteAttendance('Todos', source)}
          onExportRisk={exportRiskCsv}
        />
      )}

      {activePage === 'calendar' && (
        <CalendarView
          role={role}
          calendarRules={data.calendarRules}
          campusModules={data.campusModules}
          onEditRule={(id) => setModal({ type: 'calendarRule', id })}
          onNewEvent={() => setModal({ type: 'newEvent' })}
          onNavigate={handleNavigate}
        />
      )}

      {activePage === 'imports' && (
        <ImportsView
          records={data.records}
          cutHistory={data.cutHistory}
          lastImport={data.lastImport}
          roomId={roomId}
          onOpenCut={() => {
            setCutProgress(null);
            setModal({ type: 'cut' });
          }}
          onOpenBio={() => setModal({ type: 'bioEvent' })}
          onDownloadTemplate={downloadTemplateCsv}
          onOpenCutDetail={(id) => setModal({ type: 'cutDetail', id })}
        />
      )}

      {activePage === 'history' && (
        <HistoryView
          role={role}
          logs={data.logs}
          batches={data.batches}
          cutHistory={data.cutHistory}
          firstSnapshot={data.firstSnapshot}
          firstSnapshotDate={data.firstSnapshotDate}
          fieldChanges={data.fieldChanges}
          teamTasks={data.teamTasks}
          onOpenPvCase={(opp) => {
            if (role === 'director') {
              setModal({ type: 'pvCase', opp });
            } else {
              const t = data.teamTasks[opp];
              if (t) setModal({ type: 'task', opp, openedRevision: t.revision });
            }
          }}
          onReverseBatch={handleReverseBatch}
        />
      )}

      {activePage === 'admin' && (
        <AdminView
          users={data.users}
          campuses={data.campuses}
          catalogs={data.catalogs}
          goals={data.goals}
          datasetMode={datasetMode}
          officialSource={data.officialSource}
          campusModules={data.campusModules}
          onSaveCampusModules={handleSaveCampusModules}
          onNewUser={() => setModal({ type: 'newUser' })}
          onToggleUser={handleToggleUser}
          onResetUserPassword={() =>
            showToast('Simulación: enlace de recuperación solicitado; no se envió correo')
          }
          onOfficialSourceChange={handleOfficialSourceChange}
          onNewCampus={() => setModal({ type: 'newCampus' })}
          onAddCatalogItem={handleAddCatalogItem}
          onDatasetModeChange={handleDatasetModeChange}
          onNavigate={handleNavigate}
        />
      )}

      <AppModals
        modal={modal}
        state={data}
        role={role}
        teamAdvisor={teamAdvisor}
        ev={ev}
        roomId={roomId}
        cutProgress={cutProgress}
        onClose={() => {
          setCutProgress(null);
          setModal(null);
        }}
        onOpenModal={setModal}
        onMarkStudent={handleMarkStudent}
        onConfirmJustify={handleConfirmJustify}
        onApplyBulk={handleApplyBulk}
        onSaveStudentNote={handleSaveStudentNote}
        onSendCampusNotice={handleSendCampusNotice}
        onCloseNotice={handleCloseNotice}
        onOpenTaskFromCase={(opp) => {
          const t = data.teamTasks[opp];
          setPage('board');
          if (t) setModal({ type: 'task', opp, openedRevision: t.revision });
          else setModal(null);
        }}
        onSaveTask={handleSaveTask}
        onUpdatePvStatus={handleUpdatePvStatus}
        onSetDirectorContact={handleSetDirectorContact}
        onCreateAdvisor={handleCreateAdvisor}
        onToggleAdvisor={handleToggleAdvisor}
        onCreateTicket={handleCreateTicket}
        onReplyTicket={handleReplyTicket}
        onAssignTicket={handleAssignTicket}
        onSaveCalendarRule={handleSaveCalendarRule}
        onCreateEvent={handleCreateEvent}
        onApplyCut={handleApplyCut}
        onRetryCut={handleRetryCut}
        onReverseCut={handleReverseCut}
        onDownloadTemplate={downloadTemplateCsv}
        onCreateUser={handleCreateUser}
        onCreateCampus={handleCreateCampus}
        onSelectEventForAttendance={(eventName) => {
          setEv(eventName);
          handleRouteAttendance('Todos', 'director');
        }}
        recompraRows={filteredRecompraRows}
        onExportRecompraCsv={exportRecompraStudents}
        onToast={showToast}
      />
    </Layout>
  );
}
