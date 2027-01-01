import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Circle, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { EventCategory, TodoItem, TodoPriority } from '../../types';
import { getTodayKey } from '../../utils/dateUtils';

interface TodoViewProps {
  todos: TodoItem[];
  categories: EventCategory[];
  onAddTodo: (payload: Omit<TodoItem, 'id' | 'completed' | 'createdAt'>) => void;
  onToggleTodo: (id: string) => void;
  onDeleteTodo: (id: string) => void;
}

type StatusFilter = 'all' | 'active' | 'completed' | 'today';
type SortMode = 'newest' | 'due' | 'priority';

const PRIORITY_META: Record<TodoPriority, { label: string; badge: string; rank: number }> = {
  high: { label: '높음', badge: 'bg-rose-500/15 text-rose-400 border-rose-500/30', rank: 3 },
  medium: { label: '보통', badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30', rank: 2 },
  low: { label: '낮음', badge: 'bg-zinc-700/40 text-zinc-400 border-zinc-600/40', rank: 1 },
};

export const TodoView: React.FC<TodoViewProps> = ({
  todos,
  categories,
  onAddTodo,
  onToggleTodo,
  onDeleteTodo,
}) => {
  const todayKey = getTodayKey();
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(todayKey);
  const [priority, setPriority] = useState<TodoPriority>('medium');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? 'general');

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filteredTodos = useMemo(() => {
    return todos
      .filter((item) => {
        if (statusFilter === 'active' && item.completed) return false;
        if (statusFilter === 'completed' && !item.completed) return false;
        if (statusFilter === 'today' && item.dueDate !== todayKey) return false;
        if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (sortMode === 'priority') {
          return PRIORITY_META[b.priority].rank - PRIORITY_META[a.priority].rank;
        }
        if (sortMode === 'due') {
          if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return a.dueDate.localeCompare(b.dueDate);
        }
        return b.createdAt - a.createdAt;
      });
  }, [todos, statusFilter, categoryFilter, sortMode, todayKey]);

  const activeCount = todos.filter((t) => !t.completed).length;
  const completedCount = todos.length - activeCount;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddTodo({
      title: trimmed,
      dueDate: dueDate || undefined,
      priority,
      categoryId,
    });
    setTitle('');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* 상단 요약 + 필터 바 (Business Calendar 2 Pro 할 일 뷰 스타일) */}
      <div className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-zinc-100">할 일 목록</h1>
            <p className="text-xs text-zinc-400">
              남은 할 일 <span className="font-semibold text-accent-mint">{activeCount}</span>개 · 완료{' '}
              {completedCount}개
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-border-subtle bg-bg-base p-0.5 text-xs">
              {(
                [
                  ['all', '전체'],
                  ['today', '오늘'],
                  ['active', '미완료'],
                  ['completed', '완료됨'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`rounded-lg px-2.5 py-1.5 font-medium transition ${
                    statusFilter === key
                      ? 'bg-accent-mint text-black'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-border-subtle bg-bg-base px-2.5 py-1.5 text-xs text-zinc-200 focus:border-accent-mint focus:outline-none"
              aria-label="카테고리 필터"
            >
              <option value="all">모든 카테고리</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 rounded-xl border border-border-subtle bg-bg-base px-2.5 py-1.5 text-xs text-zinc-300">
              <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-400" />
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="bg-transparent text-xs text-zinc-200 focus:outline-none"
                aria-label="정렬 기준"
              >
                <option value="newest" className="bg-bg-surface">
                  최신순
                </option>
                <option value="due" className="bg-bg-surface">
                  마감일순
                </option>
                <option value="priority" className="bg-bg-surface">
                  우선순위순
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* 빠른 할 일 추가 폼 */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-2.5 border-t border-border-subtle pt-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="새 할 일을 입력하세요..."
              className="flex-1 rounded-xl border border-border-subtle bg-bg-base px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-accent-mint focus:outline-none"
            />
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-xl bg-accent-mint px-4 py-2.5 text-sm font-semibold text-black hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              추가
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-base px-2.5 py-1.5 text-zinc-300">
              <Calendar className="h-3.5 w-3.5 text-zinc-400" />
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="bg-transparent text-xs text-zinc-200 focus:outline-none"
              />
            </label>

            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TodoPriority)}
              className="rounded-lg border border-border-subtle bg-bg-base px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
            >
              <option value="high">우선순위: 높음</option>
              <option value="medium">우선순위: 보통</option>
              <option value="low">우선순위: 낮음</option>
            </select>

            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-lg border border-border-subtle bg-bg-base px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </form>
      </div>

      {/* 태스크 리스트 */}
      {filteredTodos.length === 0 ? (
        <div className="rounded-2xl border border-border-subtle bg-bg-surface p-10 text-center">
          <p className="text-sm font-medium text-zinc-300">표시할 할 일이 없습니다.</p>
          <p className="mt-1 text-xs text-zinc-500">위 입력창에서 첫 할 일을 등록해 보세요.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {filteredTodos.map((item) => {
            const cat = categoryMap.get(item.categoryId);
            const prio = PRIORITY_META[item.priority];
            return (
              <li
                key={item.id}
                className={`flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-bg-surface px-4 py-3 transition hover:border-border-strong ${
                  item.completed ? 'opacity-60' : ''
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleTodo(item.id)}
                    className="shrink-0 text-zinc-400 hover:text-accent-mint"
                    aria-label={item.completed ? '완료 취소' : '완료 표시'}
                  >
                    {item.completed ? (
                      <CheckCircle2 className="h-5 w-5 text-accent-mint" />
                    ) : (
                      <Circle className="h-5 w-5" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-medium ${
                        item.completed ? 'line-through text-zinc-500' : 'text-zinc-100'
                      }`}
                    >
                      {item.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                      {cat && (
                        <span className="flex items-center gap-1 text-zinc-400">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: cat.color }}
                          />
                          {cat.name}
                        </span>
                      )}
                      {item.dueDate && (
                        <span
                          className={`${
                            item.dueDate === todayKey ? 'text-accent-mint font-medium' : 'text-zinc-400'
                          }`}
                        >
                          {item.dueDate === todayKey ? '오늘' : item.dueDate}
                        </span>
                      )}
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] ${prio.badge}`}>
                        {prio.label}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteTodo(item.id)}
                  className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
                  aria-label="삭제"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
