import { DailyLog, HabitCategory, MoodLevel } from '../types';
import { addDays, getTodayKey, parseDateKey } from '../utils/dateUtils';

export const MOOD_META: Record<
  MoodLevel,
  { label: string; color: string; bg: string; emoji: string }
> = {
  5: { label: '정말 좋음', color: '#10B981', bg: 'rgba(16, 185, 129, 0.18)', emoji: '😄' },
  4: { label: '좋음', color: '#84CC16', bg: 'rgba(132, 204, 22, 0.18)', emoji: '🙂' },
  3: { label: '보통', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.18)', emoji: '😐' },
  2: { label: '나쁨', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.18)', emoji: '🙁' },
  1: { label: '끔찍함', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.18)', emoji: '😖' },
};

export interface GoalStats {
  currentStreak: number;
  longestStreak: number;
  successRate7d: number;
  successRate30d: number;
  totalCompletions: number;
  monthCompletions: number;
  weeklyDoneCount: number;
}

export function computeLogStreak(logs: Record<string, DailyLog>): {
  current: number;
  longest: number;
} {
  const dates = Object.keys(logs).sort();
  if (dates.length === 0) return { current: 0, longest: 0 };

  let longest = 0;
  let run = 0;
  let prev = '';
  for (const date of dates) {
    if (!prev || addDays(prev, 1) === date) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prev = date;
  }

  const today = getTodayKey();
  const yesterday = addDays(today, -1);
  let anchor = logs[today] ? today : logs[yesterday] ? yesterday : '';
  let current = 0;
  while (anchor && logs[anchor]) {
    current += 1;
    anchor = addDays(anchor, -1);
  }

  return { current, longest };
}

export function computeGoalStats(
  goalId: string,
  logs: Record<string, DailyLog>,
  year: number,
  monthIndex: number
): GoalStats {
  const today = getTodayKey();
  const completedDates = Object.keys(logs)
    .filter((d) => logs[d].completedGoalIds.includes(goalId))
    .sort();

  const completedSet = new Set(completedDates);

  // Longest streak
  let longestStreak = 0;
  let run = 0;
  let prev = '';
  for (const d of completedDates) {
    if (!prev || addDays(prev, 1) === d) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = d;
  }

  // Current streak (from today or yesterday backwards)
  const yesterday = addDays(today, -1);
  let anchor = completedSet.has(today) ? today : completedSet.has(yesterday) ? yesterday : '';
  let currentStreak = 0;
  while (anchor && completedSet.has(anchor)) {
    currentStreak += 1;
    anchor = addDays(anchor, -1);
  }

  // 7-day and 30-day success rates
  let done7 = 0;
  for (let i = 0; i < 7; i++) {
    if (completedSet.has(addDays(today, -i))) done7 += 1;
  }
  let done30 = 0;
  for (let i = 0; i < 30; i++) {
    if (completedSet.has(addDays(today, -i))) done30 += 1;
  }

  // Selected month completions
  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;
  const monthCompletions = completedDates.filter((d) => d.startsWith(monthPrefix)).length;

  // This week (Mon-Sun or Sun-Sat: using last 7 calendar days of current week Sun..Sat)
  const todayDate = parseDateKey(today);
  const startOfWeek = addDays(today, -todayDate.getDay());
  let weeklyDoneCount = 0;
  for (let i = 0; i < 7; i++) {
    if (completedSet.has(addDays(startOfWeek, i))) weeklyDoneCount += 1;
  }

  return {
    currentStreak,
    longestStreak,
    successRate7d: Math.round((done7 / 7) * 100),
    successRate30d: Math.round((done30 / 30) * 100),
    totalCompletions: completedDates.length,
    monthCompletions,
    weeklyDoneCount,
  };
}

export function computeMonthlyMoodSummary(
  logs: Record<string, DailyLog>,
  year: number,
  monthIndex: number
) {
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;
  const counts: Record<MoodLevel, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const monthLogs: DailyLog[] = [];

  for (const [dateKey, log] of Object.entries(logs)) {
    if (dateKey.startsWith(prefix)) {
      counts[log.mood] = (counts[log.mood] || 0) + 1;
      monthLogs.push(log);
    }
  }
  monthLogs.sort((a, b) => a.date.localeCompare(b.date));

  const total = monthLogs.length;
  const avgMood =
    total > 0 ? Number((monthLogs.reduce((s, l) => s + l.mood, 0) / total).toFixed(2)) : 0;

  // Stability (0~100): 100 - normalized stddev
  let stability = 100;
  if (total > 1) {
    const variance =
      monthLogs.reduce((s, l) => s + Math.pow(l.mood - avgMood, 2), 0) / total;
    const std = Math.sqrt(variance);
    stability = Math.max(0, Math.round(100 - (std / 2) * 100));
  }

  return { counts, monthLogs, total, avgMood, stability };
}

export function computeActivityCounts(
  logs: DailyLog[],
  categories: HabitCategory[]
): Array<{ id: string; name: string; icon: string; count: number }> {
  const itemMap = new Map<string, { name: string; icon: string }>();
  for (const cat of categories) {
    for (const item of cat.items) {
      itemMap.set(item.id, { name: item.name, icon: item.icon });
    }
  }

  const counter = new Map<string, number>();
  for (const log of logs) {
    for (const actId of log.activityIds) {
      counter.set(actId, (counter.get(actId) || 0) + 1);
    }
  }

  return Array.from(counter.entries())
    .map(([id, count]) => {
      const meta = itemMap.get(id);
      return {
        id,
        name: meta?.name ?? id,
        icon: meta?.icon ?? '✨',
        count,
      };
    })
    .sort((a, b) => b.count - a.count);
}
