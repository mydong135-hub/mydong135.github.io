import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Filter,
  MapPin,
  Moon,
  Plus,
} from 'lucide-react';
import { MOOD_META } from '../../services/analyticsService';
import { getLunarInfo, ResolvedEvent, resolveEventsForYears } from '../../services/lunarService';
import {
  CalendarDisplayFilter,
  CalendarEvent,
  CalendarViewMode,
  DailyLog,
  EventCategory,
  HabitCategory,
  HabitGoal,
  TodoItem,
} from '../../types';
import {
  addDays,
  buildMonthCells,
  formatKoreanDate,
  getTodayKey,
  getWeekStartKey,
  parseDateKey,
  WEEKDAYS_FULL_KO,
  WEEKDAYS_KO,
} from '../../utils/dateUtils';

interface CalendarViewProps {
  events: CalendarEvent[];
  categories: EventCategory[];
  todos: TodoItem[];
  dailyLogs: Record<string, DailyLog>;
  habitCategories: HabitCategory[];
  goals: HabitGoal[];
  showLunar: boolean;
  onToggleLunar: () => void;
  onToggleCategory: (categoryId: string) => void;
  onOpenNewEvent: (dateKey: string) => void;
  onOpenEditEvent: (event: CalendarEvent) => void;
  onOpenDailyLog: (dateKey: string) => void;
  onToggleTodo: (id: string) => void;
}

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 06:00 ~ 23:00

export const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  categories,
  todos,
  dailyLogs,
  habitCategories,
  goals,
  showLunar,
  onToggleLunar,
  onToggleCategory,
  onOpenNewEvent,
  onOpenEditEvent,
  onOpenDailyLog,
  onToggleTodo,
}) => {
  const todayKey = getTodayKey();
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [displayFilter, setDisplayFilter] = useState<CalendarDisplayFilter>('integrated');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [viewYear, setViewYear] = useState<number>(() => parseDateKey(todayKey).getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => parseDateKey(todayKey).getMonth());
  const [habitFilterId, setHabitFilterId] = useState<string>('all'); // 'all' | 'goal:<id>' | 'habit:<id>'

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const visibleCategoryIds = useMemo(
    () => new Set(categories.filter((c) => c.visible).map((c) => c.id)),
    [categories]
  );

  const resolvedEvents = useMemo(() => {
    const years = [viewYear - 1, viewYear, viewYear + 1];
    return resolveEventsForYears(events, years).filter((ev) =>
      visibleCategoryIds.has(ev.categoryId)
    );
  }, [events, viewYear, visibleCategoryIds]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, ResolvedEvent[]>();
    for (const ev of resolvedEvents) {
      const list = map.get(ev.resolvedDate) || [];
      list.push(ev);
      map.set(ev.resolvedDate, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => {
        if (a.isAllDay && !b.isAllDay) return -1;
        if (!a.isAllDay && b.isAllDay) return 1;
        return (a.startTime || '').localeCompare(b.startTime || '');
      });
    }
    return map;
  }, [resolvedEvents]);

  const headerLunar = useMemo(() => {
    const refDate =
      viewMode === 'month'
        ? `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-01`
        : selectedDate;
    return getLunarInfo(refDate);
  }, [viewMode, viewYear, viewMonth, selectedDate]);

  const shiftPeriod = (delta: number) => {
    if (viewMode === 'month') {
      const next = new Date(viewYear, viewMonth + delta, 1);
      setViewYear(next.getFullYear());
      setViewMonth(next.getMonth());
    } else if (viewMode === 'week') {
      const nextDate = addDays(selectedDate, delta * 7);
      setSelectedDate(nextDate);
      const d = parseDateKey(nextDate);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    } else {
      const nextDate = addDays(selectedDate, delta);
      setSelectedDate(nextDate);
      const d = parseDateKey(nextDate);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
  };

  const goToday = () => {
    const d = parseDateKey(todayKey);
    setSelectedDate(todayKey);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const headerTitle = useMemo(() => {
    if (viewMode === 'month') return `${viewYear}년 ${viewMonth + 1}월`;
    if (viewMode === 'week') {
      const start = getWeekStartKey(selectedDate, 0);
      const end = addDays(start, 6);
      const sd = parseDateKey(start);
      const ed = parseDateKey(end);
      return `${sd.getMonth() + 1}월 ${sd.getDate()}일 ~ ${ed.getMonth() + 1}월 ${ed.getDate()}일`;
    }
    return formatKoreanDate(selectedDate);
  }, [viewMode, viewYear, viewMonth, selectedDate]);

  const matchesHabitFilter = (log: DailyLog | undefined): boolean => {
    if (habitFilterId === 'all') return true;
    if (!log) return false;
    if (habitFilterId.startsWith('goal:')) {
      const gid = habitFilterId.slice(5);
      return log.completedGoalIds.includes(gid);
    }
    if (habitFilterId.startsWith('habit:')) {
      const hid = habitFilterId.slice(6);
      return log.activityIds.includes(hid);
    }
    return true;
  };

  const monthCells = useMemo(() => buildMonthCells(viewYear, viewMonth, 0), [viewYear, viewMonth]);

  const weekDays = useMemo(() => {
    const start = getWeekStartKey(selectedDate, 0);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [selectedDate]);

  const agendaDates = useMemo(() => {
    const dates = new Set<string>();
    for (let i = 0; i < 45; i++) {
      const dk = addDays(selectedDate, i);
      if ((eventsByDate.get(dk)?.length ?? 0) > 0) {
        dates.add(dk);
      }
    }
    return Array.from(dates).sort();
  }, [selectedDate, eventsByDate]);

  const selectedDayTodos = useMemo(
    () => todos.filter((t) => t.dueDate === selectedDate),
    [todos, selectedDate]
  );

  return (
    <div className="flex flex-col gap-3">
      {/* 상단 컨트롤 바 */}
      <div className="rounded-2xl border border-border-subtle bg-bg-surface p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* 날짜 이동 + 음력 간지 */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1 rounded-xl border border-border-subtle bg-bg-base p-1">
              <button
                type="button"
                onClick={() => shiftPeriod(-1)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-bg-hover hover:text-zinc-100"
                aria-label="이전"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goToday}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-bg-hover"
              >
                오늘
              </button>
              <button
                type="button"
                onClick={() => shiftPeriod(1)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-bg-hover hover:text-zinc-100"
                aria-label="다음"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div>
              <h1 className="text-base font-bold text-zinc-100 sm:text-lg">{headerTitle}</h1>
              {showLunar && (
                <p className="text-[11px] text-zinc-400">
                  음력 {headerLunar.month}월 {headerLunar.year}년({headerLunar.ganjiYear})
                </p>
              )}
            </div>
          </div>

          {/* 우측: 뷰 전환 + 음력 토글 */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-border-subtle bg-bg-base p-0.5 text-xs">
              {(
                [
                  ['month', '월간'],
                  ['week', '주간'],
                  ['day', '일간'],
                  ['agenda', '목록'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`rounded-lg px-2.5 py-1.5 font-medium transition ${
                    viewMode === mode
                      ? 'bg-accent-mint text-black'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleLunar}
              className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                showLunar
                  ? 'border-accent-mint/50 bg-accent-mintSoft text-accent-mint'
                  : 'border-border-subtle bg-bg-base text-zinc-400 hover:text-zinc-200'
              }`}
              title="음력 날짜 표시 ON/OFF"
            >
              <Moon className="h-3.5 w-3.5" />
              음력
            </button>
          </div>
        </div>

        {/* 통합 보기 / 일정만 보기 / 기록·습관 집계 보기 전환 */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
          <div className="flex rounded-xl border border-border-subtle bg-bg-base p-0.5 text-xs">
            {(
              [
                ['integrated', '통합 보기'],
                ['events_only', '일정만 보기'],
                ['log_habit_only', '기록·습관 집계 보기'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDisplayFilter(mode)}
                className={`rounded-lg px-2.5 py-1.5 font-medium transition ${
                  displayFilter === mode
                    ? 'bg-bg-hover text-accent-mint border border-accent-mint/30'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {displayFilter === 'log_habit_only' && (
            <div className="flex items-center gap-1.5 text-xs">
              <Filter className="h-3.5 w-3.5 text-accent-mint" />
              <select
                value={habitFilterId}
                onChange={(e) => setHabitFilterId(e.target.value)}
                className="rounded-xl border border-border-subtle bg-bg-base px-2.5 py-1.5 text-xs text-zinc-200 focus:border-accent-mint focus:outline-none"
                aria-label="습관 또는 목표 필터"
              >
                <option value="all">전체 기분 · 습관</option>
                <optgroup label="목표 달성 필터">
                  {goals.map((g) => (
                    <option key={g.id} value={`goal:${g.id}`}>
                      {g.icon} 목표: {g.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="생활습관 필터">
                  {habitCategories.flatMap((cat) =>
                    cat.items.map((item) => (
                      <option key={item.id} value={`habit:${item.id}`}>
                        {item.icon} {cat.name} · {item.name}
                      </option>
                    ))
                  )}
                </optgroup>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* 1. 월간 뷰 */}
      {viewMode === 'month' && (
        <div className="overflow-hidden rounded-2xl border border-border-subtle bg-bg-surface">
          <div className="grid grid-cols-7 border-b border-border-subtle bg-bg-elevated/60 text-center text-xs font-medium text-zinc-400">
            {WEEKDAYS_KO.map((w, idx) => (
              <div
                key={w}
                className={`py-2 ${
                  idx === 0 ? 'text-rose-400' : idx === 6 ? 'text-sky-400' : ''
                }`}
              >
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-border-subtle">
            {monthCells.map((cell) => {
              const isToday = cell.dateKey === todayKey;
              const isSelected = cell.dateKey === selectedDate;
              const lunar = showLunar ? getLunarInfo(cell.dateKey) : null;
              const dayEvents = eventsByDate.get(cell.dateKey) || [];
              const log = dailyLogs[cell.dateKey];
              const isHabitHighlighted =
                displayFilter === 'log_habit_only' &&
                habitFilterId !== 'all' &&
                matchesHabitFilter(log);
              const isDimmed =
                displayFilter === 'log_habit_only' &&
                habitFilterId !== 'all' &&
                !matchesHabitFilter(log);

              return (
                <div
                  key={cell.dateKey}
                  onClick={() => {
                    setSelectedDate(cell.dateKey);
                    if (displayFilter === 'log_habit_only') {
                      onOpenDailyLog(cell.dateKey);
                    }
                  }}
                  onDoubleClick={() => onOpenNewEvent(cell.dateKey)}
                  className={`group relative min-h-[84px] cursor-pointer p-1.5 transition sm:min-h-[108px] sm:p-2 ${
                    cell.isOutside ? 'bg-bg-base/50 text-zinc-600' : 'bg-bg-surface'
                  } ${isSelected ? 'ring-1 ring-inset ring-accent-mint/70 bg-bg-elevated/70' : ''} ${
                    isHabitHighlighted ? 'bg-accent-mintSoft/50 ring-1 ring-inset ring-accent-mint' : ''
                  } ${isDimmed ? 'opacity-35' : ''} hover:bg-bg-hover/50`}
                >
                  {/* 날짜 숫자 + 괄호 음력 */}
                  <div className="flex items-start justify-between gap-1">
                    <div className="flex items-baseline gap-1">
                      <span
                        className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-md px-1 text-xs font-semibold ${
                          isToday
                            ? 'bg-accent-mint text-black'
                            : cell.dayOfWeek === 0 && !cell.isOutside
                              ? 'text-rose-400'
                              : cell.dayOfWeek === 6 && !cell.isOutside
                                ? 'text-sky-400'
                                : ''
                        }`}
                      >
                        {cell.day}
                      </span>
                      {lunar && (
                        <span className="text-[10px] text-zinc-500">
                          ({lunar.isLeap ? '윤' : ''}
                          {lunar.day})
                        </span>
                      )}
                    </div>

                    {/* 통합 보기일 때 기분 미니 뱃지 */}
                    {displayFilter === 'integrated' && log && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenDailyLog(cell.dateKey);
                        }}
                        className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] transition hover:scale-110"
                        style={{ backgroundColor: MOOD_META[log.mood].color }}
                        title={`기분: ${MOOD_META[log.mood].label}`}
                      >
                        {MOOD_META[log.mood].emoji}
                      </button>
                    )}
                  </div>

                  {/* 기록·습관 집계 보기 모드 (Daylio 달력 스타일) */}
                  {displayFilter === 'log_habit_only' ? (
                    <div className="mt-2 flex flex-col items-center justify-center gap-1">
                      {log ? (
                        <>
                          <div
                            className="flex h-8 w-8 items-center justify-center rounded-full text-base shadow-sm sm:h-9 sm:w-9 sm:text-lg"
                            style={{ backgroundColor: MOOD_META[log.mood].color }}
                          >
                            {MOOD_META[log.mood].emoji}
                          </div>
                          <div className="flex flex-wrap items-center justify-center gap-0.5 text-[10px]">
                            {log.completedGoalIds.map((gid) => {
                              const g = goals.find((item) => item.id === gid);
                              return g ? (
                                <span key={gid} title={g.name}>
                                  {g.icon}
                                </span>
                              ) : null;
                            })}
                            {log.activityIds.length > 0 && (
                              <span className="rounded bg-bg-base px-1 text-[9px] text-zinc-300">
                                +{log.activityIds.length}
                              </span>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="mt-1 h-7 w-7 rounded-full border border-dashed border-zinc-700/70 opacity-40 group-hover:opacity-80" />
                      )}
                    </div>
                  ) : (
                    /* 통합 / 일정만 보기: 일정 칩 리스트 */
                    <div className="mt-1 space-y-0.5">
                      {dayEvents.slice(0, 3).map((ev) => {
                        const cat = categoryMap.get(ev.categoryId);
                        const color = cat?.color || '#10B981';
                        return (
                          <button
                            key={ev.instanceKey}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenEditEvent(ev);
                            }}
                            className="flex w-full items-center gap-1 truncate rounded px-1 py-0.5 text-left text-[10px] font-medium text-zinc-950 transition hover:brightness-110"
                            style={{ backgroundColor: color }}
                            title={`${ev.title}${ev.location ? ` (${ev.location})` : ''}`}
                          >
                            {!ev.isAllDay && ev.startTime && (
                              <span className="opacity-75">{ev.startTime}</span>
                            )}
                            <span className="truncate">{ev.title}</span>
                          </button>
                        );
                      })}
                      {dayEvents.length > 3 && (
                        <div className="px-1 text-[10px] text-zinc-400">
                          +{dayEvents.length - 3}개 더
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. 주간 뷰 (상단 종일/기념일 + 세로 타임라인) */}
      {viewMode === 'week' && (
        <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-bg-surface">
          <div className="min-w-[680px]">
            {/* 요일 헤더 */}
            <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-border-subtle bg-bg-elevated/60">
              <div className="border-r border-border-subtle p-2 text-center text-[11px] text-zinc-500">
                시간
              </div>
              {weekDays.map((dk) => {
                const d = parseDateKey(dk);
                const lunar = showLunar ? getLunarInfo(dk) : null;
                const isToday = dk === todayKey;
                return (
                  <button
                    key={dk}
                    type="button"
                    onClick={() => {
                      setSelectedDate(dk);
                      setViewMode('day');
                    }}
                    className={`border-r border-border-subtle p-2 text-center transition last:border-r-0 hover:bg-bg-hover ${
                      isToday ? 'bg-accent-mintSoft/40' : ''
                    }`}
                  >
                    <div className="text-[11px] text-zinc-400">
                      {WEEKDAYS_KO[d.getDay()]} {d.getDate()}
                    </div>
                    {lunar && (
                      <div className="text-[10px] text-zinc-500">
                        {lunar.month}/{lunar.day}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* 상단 종일/기념일 영역 */}
            <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-border-subtle bg-bg-base/40">
              <div className="border-r border-border-subtle p-1.5 text-center text-[10px] text-zinc-500">
                종일
              </div>
              {weekDays.map((dk) => {
                const allDayEvents = (eventsByDate.get(dk) || []).filter((e) => e.isAllDay);
                return (
                  <div
                    key={dk}
                    className="min-h-[40px] space-y-1 border-r border-border-subtle p-1 last:border-r-0"
                  >
                    {allDayEvents.map((ev) => (
                      <button
                        key={ev.instanceKey}
                        type="button"
                        onClick={() => onOpenEditEvent(ev)}
                        className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium text-zinc-950"
                        style={{
                          backgroundColor: categoryMap.get(ev.categoryId)?.color || '#10B981',
                        }}
                      >
                        {ev.title}
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>

            {/* 세로 타임라인 */}
            <div className="max-h-[480px] overflow-y-auto">
              {HOURS.map((hour) => {
                const hourStr = `${String(hour).padStart(2, '0')}`;
                return (
                  <div
                    key={hour}
                    className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-border-subtle/70"
                  >
                    <div className="border-r border-border-subtle px-2 py-2 text-right text-[11px] text-zinc-500">
                      {hourStr}:00
                    </div>
                    {weekDays.map((dk) => {
                      const hourEvents = (eventsByDate.get(dk) || []).filter(
                        (e) => !e.isAllDay && e.startTime?.startsWith(hourStr)
                      );
                      return (
                        <div
                          key={dk}
                          onClick={() => onOpenNewEvent(dk)}
                          className="min-h-[42px] cursor-pointer space-y-0.5 border-r border-border-subtle/70 p-1 last:border-r-0 hover:bg-bg-hover/40"
                        >
                          {hourEvents.map((ev) => (
                            <button
                              key={ev.instanceKey}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenEditEvent(ev);
                              }}
                              className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium text-zinc-950"
                              style={{
                                backgroundColor:
                                  categoryMap.get(ev.categoryId)?.color || '#10B981',
                              }}
                            >
                              {ev.startTime} {ev.title}
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3. 일간 뷰 (좌측 시간표 + 우측 할 일/기록 요약 분할) */}
      {viewMode === 'day' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* 좌측: 종일 + 시간표 */}
          <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4 lg:col-span-2">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-200">시간표</h2>
              <button
                type="button"
                onClick={() => onOpenNewEvent(selectedDate)}
                className="flex items-center gap-1 rounded-lg bg-accent-mint px-2.5 py-1 text-xs font-semibold text-black hover:bg-emerald-400"
              >
                <Plus className="h-3.5 w-3.5" />
                일정 추가
              </button>
            </div>

            {/* 종일 일정 */}
            {(eventsByDate.get(selectedDate) || []).some((e) => e.isAllDay) && (
              <div className="mb-3 space-y-1.5 rounded-xl border border-border-subtle bg-bg-base p-2.5">
                <span className="text-[11px] font-medium text-zinc-400">종일 / 기념일</span>
                {(eventsByDate.get(selectedDate) || [])
                  .filter((e) => e.isAllDay)
                  .map((ev) => (
                    <button
                      key={ev.instanceKey}
                      type="button"
                      onClick={() => onOpenEditEvent(ev)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-zinc-950"
                      style={{
                        backgroundColor: categoryMap.get(ev.categoryId)?.color || '#10B981',
                      }}
                    >
                      <span>{ev.title}</span>
                      {ev.location && (
                        <span className="flex items-center gap-1 text-[10px] opacity-80">
                          <MapPin className="h-3 w-3" />
                          {ev.location}
                        </span>
                      )}
                    </button>
                  ))}
              </div>
            )}

            <div className="max-h-[440px] divide-y divide-border-subtle/70 overflow-y-auto">
              {HOURS.map((hour) => {
                const hourStr = String(hour).padStart(2, '0');
                const slotEvents = (eventsByDate.get(selectedDate) || []).filter(
                  (e) => !e.isAllDay && e.startTime?.startsWith(hourStr)
                );
                return (
                  <div key={hour} className="flex min-h-[44px] items-stretch gap-3 py-1">
                    <div className="w-12 shrink-0 pt-1 text-right text-xs text-zinc-500">
                      {hourStr}:00
                    </div>
                    <div className="flex-1 space-y-1">
                      {slotEvents.map((ev) => (
                        <button
                          key={ev.instanceKey}
                          type="button"
                          onClick={() => onOpenEditEvent(ev)}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-zinc-950"
                          style={{
                            backgroundColor: categoryMap.get(ev.categoryId)?.color || '#10B981',
                          }}
                        >
                          <span>
                            {ev.startTime} {ev.title}
                          </span>
                          {ev.location && (
                            <span className="flex items-center gap-1 text-[10px] opacity-80">
                              <MapPin className="h-3 w-3" />
                              {ev.location}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 우측: 오늘의 기분·기록 + 할 일 */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-200">오늘의 기록 (Daylio)</h2>
                <button
                  type="button"
                  onClick={() => onOpenDailyLog(selectedDate)}
                  className="flex items-center gap-1 rounded-lg border border-accent-mint/40 bg-accent-mintSoft px-2.5 py-1 text-xs font-medium text-accent-mint hover:bg-accent-mint/25"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  {dailyLogs[selectedDate] ? '수정하기' : '기록하기'}
                </button>
              </div>
              {dailyLogs[selectedDate] ? (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full text-xl"
                      style={{
                        backgroundColor: MOOD_META[dailyLogs[selectedDate].mood].color,
                      }}
                    >
                      {MOOD_META[dailyLogs[selectedDate].mood].emoji}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-zinc-100">
                        {MOOD_META[dailyLogs[selectedDate].mood].label}
                      </p>
                      <p className="text-xs text-zinc-400">
                        활동 {dailyLogs[selectedDate].activityIds.length}개 · 목표{' '}
                        {dailyLogs[selectedDate].completedGoalIds.length}개 달성
                      </p>
                    </div>
                  </div>
                  {dailyLogs[selectedDate].memo && (
                    <p className="rounded-xl bg-bg-base p-2.5 text-xs text-zinc-300">
                      {dailyLogs[selectedDate].memo}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-3 text-xs text-zinc-500">
                  아직 기록된 기분과 습관이 없습니다. 아이콘 터치만으로 빠르게 남겨보세요.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
              <h2 className="mb-3 text-sm font-semibold text-zinc-200">
                이 날의 할 일 ({selectedDayTodos.length})
              </h2>
              {selectedDayTodos.length === 0 ? (
                <p className="text-xs text-zinc-500">등록된 할 일이 없습니다.</p>
              ) : (
                <ul className="space-y-2">
                  {selectedDayTodos.map((t) => (
                    <li key={t.id} className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onToggleTodo(t.id)}
                        className="text-zinc-400 hover:text-accent-mint"
                      >
                        {t.completed ? (
                          <CheckCircle2 className="h-4 w-4 text-accent-mint" />
                        ) : (
                          <Circle className="h-4 w-4" />
                        )}
                      </button>
                      <span className={t.completed ? 'line-through text-zinc-500' : 'text-zinc-200'}>
                        {t.title}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. 목록(아젠다) 뷰 */}
      {viewMode === 'agenda' && (
        <div className="space-y-3 rounded-2xl border border-border-subtle bg-bg-surface p-4">
          {agendaDates.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-400">
              앞으로 45일 이내에 예정된 일정이 없습니다.
            </div>
          ) : (
            agendaDates.map((dk) => {
              const d = parseDateKey(dk);
              const lunar = getLunarInfo(dk);
              const dayEvents = eventsByDate.get(dk) || [];
              return (
                <div key={dk} className="border-b border-border-subtle pb-3 last:border-b-0">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="text-sm font-semibold text-zinc-200">
                      {d.getMonth() + 1}월 {d.getDate()}일{' '}
                      <span className="text-zinc-500">|</span>{' '}
                      <span className="text-xs font-normal text-zinc-400">
                        {lunar.month}월 {lunar.day}일, {lunar.year}년({lunar.ganjiYear}){' '}
                        {WEEKDAYS_FULL_KO[d.getDay()]}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenNewEvent(dk)}
                      className="rounded-lg p-1 text-zinc-400 hover:bg-bg-hover hover:text-zinc-100"
                      aria-label="이 날짜에 일정 추가"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    {dayEvents.map((ev) => {
                      const cat = categoryMap.get(ev.categoryId);
                      const color = cat?.color || '#10B981';
                      return (
                        <button
                          key={ev.instanceKey}
                          type="button"
                          onClick={() => onOpenEditEvent(ev)}
                          className="flex w-full items-center gap-3 rounded-xl border border-border-subtle bg-bg-base p-2.5 text-left transition hover:border-border-strong"
                        >
                          <div
                            className="flex h-11 w-14 shrink-0 flex-col items-center justify-center rounded-lg text-[11px] font-bold text-zinc-950"
                            style={{ backgroundColor: color }}
                          >
                            {ev.isAllDay ? (
                              <span>24시간</span>
                            ) : (
                              <>
                                <span>{ev.startTime || '--:--'}</span>
                                {ev.endTime && <span className="text-[9px] opacity-75">{ev.endTime}</span>}
                              </>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-zinc-100">{ev.title}</p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                              <span>{cat?.name}</span>
                              {ev.location && (
                                <span className="flex items-center gap-0.5 text-zinc-300">
                                  <MapPin className="h-3 w-3 text-accent-mint" />
                                  {ev.location}
                                </span>
                              )}
                              {ev.calendarType === 'lunar' && (
                                <span className="text-amber-400">
                                  음력{ev.isLeapMonth ? '(윤)' : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 하단 캘린더 카테고리/소스 컬러 바 (Business Calendar 2 Pro 스타일) */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border-subtle bg-bg-surface px-3 py-2.5">
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onToggleCategory(cat.id)}
            className={`relative rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              cat.visible ? 'text-zinc-100 bg-bg-base' : 'text-zinc-500 opacity-50'
            }`}
          >
            {cat.name}
            <span
              className="absolute bottom-0 left-1.5 right-1.5 h-0.5 rounded-full"
              style={{ backgroundColor: cat.visible ? cat.color : '#3f3f46' }}
            />
          </button>
        ))}
      </div>
    </div>
  );
};
