import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Flame,
  Image as ImageIcon,
  Plus,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  computeActivityCounts,
  computeGoalStats,
  computeLogStreak,
  computeMonthlyMoodSummary,
  MOOD_META,
} from '../../services/analyticsService';
import { DailyLog, HabitCategory, HabitGoal, MoodLevel } from '../../types';
import {
  buildMonthCells,
  formatKoreanDate,
  getTodayKey,
  parseDateKey,
  WEEKDAYS_KO,
} from '../../utils/dateUtils';
import { HabitIcon } from '../common/HabitIcon';

interface AnalyticsViewProps {
  dailyLogs: Record<string, DailyLog>;
  habitCategories: HabitCategory[];
  goals: HabitGoal[];
  onAddGoal: (goal: Omit<HabitGoal, 'id'>) => void;
  onOpenDailyLog: (dateKey: string) => void;
  onOpenPdf?: () => void;
  onOpenGoalManager?: () => void;
}

type AnalyticsTab = 'mood' | 'goals' | 'mood_calendar' | 'photos';

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  dailyLogs,
  habitCategories,
  goals,
  onAddGoal,
  onOpenDailyLog,
  onOpenPdf,
  onOpenGoalManager,
}) => {
  const todayKey = getTodayKey();
  const todayDate = parseDateKey(todayKey);

  const [tab, setTab] = useState<AnalyticsTab>('mood');
  const [viewYear, setViewYear] = useState(todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(todayDate.getMonth());
  const [selectedGoalId, setSelectedGoalId] = useState<string>(goals[0]?.id || '');

  const [showAddGoal, setShowAddGoal] = useState(false);
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalIcon, setNewGoalIcon] = useState('🎯');

  const [photoScope, setPhotoScope] = useState<'all' | 'month'>('all');
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    src: string;
    date: string;
    mood: MoodLevel;
    memo: string;
  } | null>(null);

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const logStreak = useMemo(() => computeLogStreak(dailyLogs), [dailyLogs]);
  const monthlyMood = useMemo(
    () => computeMonthlyMoodSummary(dailyLogs, viewYear, viewMonth),
    [dailyLogs, viewYear, viewMonth]
  );
  const activityCounts = useMemo(
    () => computeActivityCounts(monthlyMood.monthLogs, habitCategories),
    [monthlyMood.monthLogs, habitCategories]
  );

  const metricAverages = useMemo(() => {
    const logs = monthlyMood.monthLogs;
    if (logs.length === 0) return { stress: 0, sleepQuality: 0, foodHealth: 0 };
    const avg = (key: 'stress' | 'sleepQuality' | 'foodHealth') => {
      const vals = logs.map((l) => l.metrics?.[key]).filter((v): v is number => typeof v === 'number');
      if (vals.length === 0) return 0;
      return Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));
    };
    return {
      stress: avg('stress'),
      sleepQuality: avg('sleepQuality'),
      foodHealth: avg('foodHealth'),
    };
  }, [monthlyMood.monthLogs]);

  const activeGoal = goals.find((g) => g.id === selectedGoalId) || goals[0];
  const goalStats = useMemo(
    () =>
      activeGoal
        ? computeGoalStats(activeGoal.id, dailyLogs, viewYear, viewMonth)
        : null,
    [activeGoal, dailyLogs, viewYear, viewMonth]
  );

  const monthCells = useMemo(() => buildMonthCells(viewYear, viewMonth, 1), [viewYear, viewMonth]);

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGoalName.trim();
    if (!trimmed) return;
    onAddGoal({
      name: trimmed,
      icon: newGoalIcon.trim() || '🎯',
      description: `매일 ${trimmed} 실천하기`,
      targetDaysPerWeek: 7,
      color: '#10B981',
    });
    setNewGoalName('');
    setShowAddGoal(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* 상단 월 선택 + 대시보드 탭 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-bg-surface p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="rounded-lg border border-border-subtle bg-bg-base p-1.5 text-zinc-400 hover:text-zinc-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h1 className="min-w-[110px] text-center text-base font-bold text-zinc-100">
            {viewYear}년 {viewMonth + 1}월
          </h1>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="rounded-lg border border-border-subtle bg-bg-base p-1.5 text-zinc-400 hover:text-zinc-100"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-border-subtle bg-bg-base p-0.5 text-xs">
            {(
              [
                ['mood', '기분 분석'],
                ['mood_calendar', '기분 월별 달력'],
                ['goals', '목표 분석'],
                ['photos', '사진첩'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  tab === key
                    ? 'bg-accent-mint text-black'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {onOpenPdf && (
            <button
              type="button"
              onClick={onOpenPdf}
              className="flex items-center gap-1 rounded-xl border border-border-subtle bg-bg-base px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-accent-mint hover:text-accent-mint"
            >
              <FileDown className="h-3.5 w-3.5" />
              일기 PDF
            </button>
          )}
        </div>
      </div>

      {/* 1. 기분 분석 대시보드 */}
      {tab === 'mood' && (
        <div className="space-y-4">
          {/* 기록 연속 일수 + 기분 안정성 */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-200">기록 연속 일수</h2>
                <Flame className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-bold text-accent-mint">{logStreak.current}일</span>
                <span className="text-xs text-zinc-400">최장 {logStreak.longest}일</span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                이번 달 총 {monthlyMood.total}회 기록됨
              </p>
            </div>

            <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-200">기분 안정성 &amp; 평균</h2>
                <TrendingUp className="h-4 w-4 text-accent-blue" />
              </div>
              <div className="mt-3 flex items-baseline gap-3">
                <span className="text-3xl font-bold text-accent-blue">
                  {monthlyMood.total > 0 ? `${monthlyMood.stability}%` : '-'}
                </span>
                <span className="text-xs text-zinc-400">
                  평균 점수 {monthlyMood.total > 0 ? `${monthlyMood.avgMood} / 5` : '-'}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                감정 기복이 적을수록 안정성 지수가 높아집니다.
              </p>
            </div>
          </div>

          {/* 기분 추이 차트 (SVG) */}
          <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
            <h2 className="mb-3 text-sm font-semibold text-zinc-200">기분 차트</h2>
            {monthlyMood.monthLogs.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">
                이번 달에 기록된 기분이 아직 없습니다.
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
                <svg viewBox="0 0 600 160" className="h-40 w-full min-w-[420px]">
                  {[1, 2, 3, 4, 5].map((lvl) => {
                    const y = 140 - (lvl - 1) * 30;
                    return (
                      <line
                        key={lvl}
                        x1={24}
                        y1={y}
                        x2={580}
                        y2={y}
                        stroke="#23262B"
                        strokeDasharray="3 3"
                      />
                    );
                  })}
                  {monthlyMood.monthLogs.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="2.5"
                      points={monthlyMood.monthLogs
                        .map((log, idx) => {
                          const x =
                            32 +
                            (idx / Math.max(1, monthlyMood.monthLogs.length - 1)) * 536;
                          const y = 140 - (log.mood - 1) * 30;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />
                  )}
                  {monthlyMood.monthLogs.map((log, idx) => {
                    const x =
                      monthlyMood.monthLogs.length === 1
                        ? 300
                        : 32 + (idx / (monthlyMood.monthLogs.length - 1)) * 536;
                    const y = 140 - (log.mood - 1) * 30;
                    return (
                      <g key={log.date}>
                        <circle
                          cx={x}
                          cy={y}
                          r={6}
                          fill={MOOD_META[log.mood].color}
                          stroke="#0A0B0D"
                          strokeWidth="2"
                        />
                        <text
                          x={x}
                          y={156}
                          textAnchor="middle"
                          fontSize="9"
                          fill="#71717a"
                        >
                          {Number(log.date.slice(8))}일
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </div>

          {/* 기분별 횟수 (반원 게이지 + 뱃지) */}
          <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
            <h2 className="mb-3 text-sm font-semibold text-zinc-200">기분별 횟수</h2>
            <div className="flex flex-col items-center">
              <div className="relative flex h-28 w-52 items-end justify-center overflow-hidden">
                <div className="h-44 w-44 rounded-full border-[14px] border-bg-elevated border-b-transparent border-l-accent-blue border-t-accent-mint" />
                <div className="absolute bottom-2 text-center">
                  <div className="text-2xl font-bold text-zinc-100">{monthlyMood.total}</div>
                  <div className="text-[11px] text-zinc-400">총 기록</div>
                </div>
              </div>

              <div className="mt-4 grid w-full grid-cols-5 gap-2">
                {([5, 4, 3, 2, 1] as MoodLevel[]).map((lvl) => {
                  const meta = MOOD_META[lvl];
                  const cnt = monthlyMood.counts[lvl] || 0;
                  return (
                    <div
                      key={lvl}
                      className="flex flex-col items-center rounded-xl border border-border-subtle bg-bg-base p-2.5"
                    >
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-full text-lg"
                        style={{ backgroundColor: meta.color }}
                      >
                        {meta.emoji}
                      </span>
                      <span className="mt-1.5 text-[11px] text-zinc-400">{meta.label}</span>
                      <span className="text-xs font-bold text-zinc-100">{cnt}회</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 활동별 횟수 & 수치 지표 */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
              <h2 className="mb-3 text-sm font-semibold text-zinc-200">활동별 횟수 (TOP)</h2>
              {activityCounts.length === 0 ? (
                <p className="text-xs text-zinc-500">기록된 활동이 없습니다.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {activityCounts.slice(0, 12).map((act) => (
                    <div
                      key={act.id}
                      className="flex items-center gap-1.5 rounded-full border border-border-subtle bg-bg-base px-3 py-1.5 text-xs"
                    >
                      <span>{act.icon}</span>
                      <span className="text-zinc-200">{act.name}</span>
                      <span className="rounded-full bg-accent-mintSoft px-1.5 py-0.5 text-[10px] font-bold text-accent-mint">
                        {act.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
              <h2 className="mb-3 text-sm font-semibold text-zinc-200">
                스트레스 · 수면 · 식품 건강도 평균
              </h2>
              <div className="space-y-3">
                {[
                  { label: '스트레스', val: metricAverages.stress, color: '#F59E0B' },
                  { label: '수면 품질', val: metricAverages.sleepQuality, color: '#A78BFA' },
                  { label: '식품 건강도', val: metricAverages.foodHealth, color: '#84CC16' },
                ].map((m) => (
                  <div key={m.label}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-zinc-300">{m.label}</span>
                      <span className="font-semibold text-zinc-100">
                        {m.val > 0 ? `${m.val} / 5` : '-'}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-bg-base">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${(m.val / 5) * 100}%`,
                          backgroundColor: m.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. 기분 월별 집계 달력 (Daylio 스타일) */}
      {tab === 'mood_calendar' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-zinc-200">
                이모티콘 {monthlyMood.total}×
              </span>
              <div className="flex flex-wrap gap-2 text-xs">
                {([5, 4, 3, 2, 1] as MoodLevel[]).map((lvl) => (
                  <span key={lvl} className="flex items-center gap-1 text-zinc-300">
                    <span>{MOOD_META[lvl].emoji}</span>
                    <span>{monthlyMood.counts[lvl] || 0}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center text-xs text-zinc-400">
              {['월', '화', '수', '목', '금', '토', '일'].map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
              {monthCells.map((cell) => {
                const log = dailyLogs[cell.dateKey];
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => onOpenDailyLog(cell.dateKey)}
                    className={`flex flex-col items-center gap-1 rounded-xl p-1.5 transition hover:bg-bg-hover ${
                      cell.isOutside ? 'opacity-30' : ''
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-lg ${
                        log ? '' : 'bg-bg-elevated/70'
                      }`}
                      style={log ? { backgroundColor: MOOD_META[log.mood].color } : undefined}
                    >
                      {log ? MOOD_META[log.mood].emoji : ''}
                    </div>
                    <span className="text-[11px] text-zinc-400">{cell.day}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3. 목표 분석 대시보드 */}
      {tab === 'goals' && (
        <div className="space-y-4">
          {/* 목표 선택 & 추가 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-bg-surface p-4">
            <div className="flex flex-wrap gap-2">
              {goals.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGoalId(g.id)}
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    activeGoal?.id === g.id
                      ? 'border-accent-mint bg-accent-mintSoft text-accent-mint'
                      : 'border-border-subtle bg-bg-base text-zinc-300 hover:border-border-strong'
                  }`}
                >
                  <HabitIcon id={g.id} icon={g.icon} prohibited={g.prohibited} className="h-5 w-5" />
                  {g.name}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => (onOpenGoalManager ? onOpenGoalManager() : setShowAddGoal((prev) => !prev))}
              className="flex items-center gap-1 rounded-xl border border-border-subtle bg-bg-base px-3 py-1.5 text-xs text-zinc-200 hover:border-accent-mint"
            >
              <Plus className="h-3.5 w-3.5 text-accent-mint" />
              목표 설정
            </button>
          </div>

          {showAddGoal && (
            <form
              onSubmit={handleCreateGoal}
              className="flex items-center gap-2 rounded-2xl border border-border-subtle bg-bg-surface p-3"
            >
              <input
                type="text"
                value={newGoalIcon}
                onChange={(e) => setNewGoalIcon(e.target.value)}
                maxLength={4}
                className="w-12 rounded-xl border border-border-subtle bg-bg-base py-2 text-center text-sm"
              />
              <input
                type="text"
                value={newGoalName}
                onChange={(e) => setNewGoalName(e.target.value)}
                placeholder="목표 이름 (예: 운동, 독서 30분)"
                className="flex-1 rounded-xl border border-border-subtle bg-bg-base px-3 py-2 text-sm text-zinc-100 focus:border-accent-mint focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-accent-mint px-4 py-2 text-xs font-bold text-black"
              >
                추가
              </button>
            </form>
          )}

          {activeGoal && goalStats && (
            <>
              {/* 상단 배너 + 주간 달성 바 */}
              <div className="rounded-2xl border border-border-subtle bg-bg-surface p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-mintSoft text-2xl">
                    <HabitIcon
                      id={activeGoal.id}
                      icon={activeGoal.icon}
                      prohibited={activeGoal.prohibited}
                      className="h-9 w-9"
                    />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-zinc-100">{activeGoal.name}</h2>
                    <p className="text-xs text-zinc-400">{activeGoal.description}</p>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-border-subtle bg-bg-base p-3">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-300">이번 주 달성 현황</span>
                    <span className="font-semibold text-accent-mint">
                      {goalStats.weeklyDoneCount} / {activeGoal.targetDaysPerWeek}일
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-2">
                    {WEEKDAYS_KO.map((w, idx) => {
                      const filled = idx < goalStats.weeklyDoneCount;
                      return (
                        <div key={w} className="flex flex-col items-center gap-1">
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-full ${
                              filled
                                ? 'bg-accent-mint text-black'
                                : 'bg-bg-elevated text-zinc-600'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </div>
                          <span className="text-[10px] text-zinc-500">{w}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 현재 / 최장 연속 기록 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
                  <div className="flex items-center gap-1.5 text-2xl font-bold text-zinc-100">
                    {goalStats.currentStreak}
                    <Flame className="h-5 w-5 text-amber-400" />
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">현재 연속 기록</p>
                </div>
                <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
                  <div className="flex items-center gap-1.5 text-2xl font-bold text-zinc-100">
                    {goalStats.longestStreak}
                    <Award className="h-5 w-5 text-accent-blue" />
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">최장 연속 기록</p>
                </div>
              </div>

              {/* 목표 월간 체크 달력 */}
              <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
                <h3 className="mb-3 text-sm font-semibold text-zinc-200">
                  {viewYear}년 {viewMonth + 1}월 체크 달력
                </h3>
                <div className="grid grid-cols-7 gap-2 text-center text-xs">
                  {['월', '화', '수', '목', '금', '토', '일'].map((w) => (
                    <div key={w} className="text-zinc-500">
                      {w}
                    </div>
                  ))}
                  {monthCells.map((cell) => {
                    const completed = dailyLogs[cell.dateKey]?.completedGoalIds.includes(
                      activeGoal.id
                    );
                    const isToday = cell.dateKey === todayKey;
                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        onClick={() => onOpenDailyLog(cell.dateKey)}
                        className={`flex flex-col items-center gap-1 rounded-xl p-1 ${
                          cell.isOutside ? 'opacity-30' : ''
                        }`}
                      >
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                            completed
                              ? 'bg-accent-mint text-black'
                              : 'bg-bg-elevated text-zinc-600'
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </div>
                        <span
                          className={`text-[10px] ${
                            isToday ? 'font-bold text-accent-mint' : 'text-zinc-400'
                          }`}
                        >
                          {cell.day}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 성공률 & 누적 완료 횟수 */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
                  <div className="text-xl font-bold text-zinc-100">{goalStats.successRate7d}%</div>
                  <p className="mt-1 text-xs text-zinc-400">최근 7일 성공률</p>
                </div>
                <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
                  <div className="text-xl font-bold text-zinc-100">{goalStats.successRate30d}%</div>
                  <p className="mt-1 text-xs text-zinc-400">최근 30일 성공률</p>
                </div>
                <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
                  <div className="flex items-center gap-1 text-xl font-bold text-accent-mint">
                    {goalStats.totalCompletions}×
                    <Target className="h-4 w-4" />
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">총 완료 횟수</p>
                </div>
                <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
                  <div className="text-xl font-bold text-zinc-100">
                    {goalStats.monthCompletions}×
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">{viewMonth + 1}월 완료</p>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* 4. 사진만 모아보기 (사진첩) */}
      {tab === 'photos' && (() => {
        const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
        const photoEntries = Object.values(dailyLogs)
          .filter((log) => log.photos.length > 0 && (photoScope === 'all' || log.date.startsWith(monthPrefix)))
          .sort((a, b) => b.date.localeCompare(a.date));
        const totalPhotos = photoEntries.reduce((sum, l) => sum + l.photos.length, 0);

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-bg-surface p-4">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-accent-mint" />
                <span className="text-sm font-semibold text-zinc-100">
                  mydong_diary 사진첩
                </span>
                <span className="rounded-full bg-accent-mintSoft px-2 py-0.5 text-xs font-semibold text-accent-mint">
                  {totalPhotos}장
                </span>
              </div>

              <div className="flex rounded-xl border border-border-subtle bg-bg-base p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setPhotoScope('all')}
                  className={`rounded-lg px-3 py-1 font-medium transition ${
                    photoScope === 'all' ? 'bg-accent-mint text-black' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  전체 기간
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoScope('month')}
                  className={`rounded-lg px-3 py-1 font-medium transition ${
                    photoScope === 'month' ? 'bg-accent-mint text-black' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {viewMonth + 1}월만 보기
                </button>
              </div>
            </div>

            {photoEntries.length === 0 ? (
              <div className="rounded-2xl border border-border-subtle bg-bg-surface p-10 text-center">
                <p className="text-sm font-medium text-zinc-300">저장된 사진이 없습니다.</p>
                <p className="mt-1 text-xs text-zinc-500">
                  mydong_diary에서 하루 최대 10장까지 사진을 첨부해 보세요.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {photoEntries.map((log) => (
                  <div
                    key={log.date}
                    className="rounded-2xl border border-border-subtle bg-bg-surface p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => onOpenDailyLog(log.date)}
                        className="flex items-center gap-2 text-left hover:text-accent-mint"
                      >
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-full text-xs"
                          style={{ backgroundColor: MOOD_META[log.mood].color }}
                        >
                          {MOOD_META[log.mood].emoji}
                        </span>
                        <span className="text-sm font-semibold text-zinc-100">
                          {formatKoreanDate(log.date)}
                        </span>
                        <span className="text-xs text-zinc-400">({log.photos.length}장)</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {log.photos.map((src, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setLightboxPhoto({
                              src,
                              date: log.date,
                              mood: log.mood,
                              memo: log.memo,
                            })
                          }
                          className="group aspect-square overflow-hidden rounded-xl border border-border-subtle bg-bg-base"
                        >
                          <img
                            src={src}
                            alt={`${log.date} 사진 ${idx + 1}`}
                            className="h-full w-full object-cover transition group-hover:scale-105"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* 사진 크게 보기 라이트박스 */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-2xl border border-border-subtle bg-bg-surface"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
              <div className="flex items-center gap-2">
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full text-xs"
                  style={{ backgroundColor: MOOD_META[lightboxPhoto.mood].color }}
                >
                  {MOOD_META[lightboxPhoto.mood].emoji}
                </span>
                <span className="text-sm font-semibold text-zinc-100">
                  {formatKoreanDate(lightboxPhoto.date)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const targetDate = lightboxPhoto.date;
                    setLightboxPhoto(null);
                    onOpenDailyLog(targetDate);
                  }}
                  className="rounded-lg bg-accent-mintSoft px-2.5 py-1 text-xs font-medium text-accent-mint hover:bg-accent-mint/25"
                >
                  일기 열기
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(null)}
                  className="rounded-lg p-1 text-zinc-400 hover:bg-bg-hover hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <img
              src={lightboxPhoto.src}
              alt="선택된 사진"
              className="max-h-[70vh] w-full object-contain bg-black"
            />
            {lightboxPhoto.memo && (
              <p className="border-t border-border-subtle p-3 text-xs text-zinc-300">
                {lightboxPhoto.memo}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
