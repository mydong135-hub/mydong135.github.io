import React, { useState } from 'react';
import { Edit2, Plus, Target, Trash2, X } from 'lucide-react';
import { HabitGoal } from '../../types';
import { HabitIcon } from '../common/HabitIcon';

interface GoalManagerModalProps {
  isOpen: boolean;
  goals: HabitGoal[];
  onClose: () => void;
  onAddGoal: (goal: Omit<HabitGoal, 'id'>) => void;
  onUpdateGoal: (id: string, patch: Partial<Omit<HabitGoal, 'id'>>) => void;
  onDeleteGoal: (id: string) => void;
}

const PRESET_GOAL_ICONS = [
  '🍸',
  '💰',
  '🪙',
  '🏋️',
  '🏃',
  '🚶',
  '💧',
  '🥗',
  '📖',
  '🧘',
  '😴',
  '⏰',
  '🎯',
  '🍬',
  '🥤',
  '🍜',
  '☕',
  '🚭',
  '🧹',
  '✍️',
];

export const GoalManagerModal: React.FC<GoalManagerModalProps> = ({
  isOpen,
  goals,
  onClose,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('🎯');
  const [targetDaysPerWeek, setTargetDaysPerWeek] = useState(7);
  const [prohibited, setProhibited] = useState(false);

  if (!isOpen) return null;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setIcon('🎯');
    setTargetDaysPerWeek(7);
    setProhibited(false);
  };

  const startEdit = (goal: HabitGoal) => {
    setEditingId(goal.id);
    setName(goal.name);
    setDescription(goal.description);
    setIcon(goal.icon);
    setTargetDaysPerWeek(goal.targetDaysPerWeek);
    setProhibited(Boolean(goal.prohibited));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const payload = {
      name: trimmed,
      description: description.trim() || `매일 ${trimmed} 실천하기`,
      icon: icon.trim() || '🎯',
      targetDaysPerWeek,
      color: '#10B981',
      prohibited,
    };
    if (editingId) {
      onUpdateGoal(editingId, payload);
    } else {
      onAddGoal(payload);
    }
    resetForm();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-border-subtle bg-bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-accent-mint" />
            <h2 className="text-base font-semibold text-zinc-100">목표 설정 · 관리</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-bg-hover hover:text-zinc-100"
            aria-label="닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* 등록된 목표 목록 */}
          <div>
            <h3 className="mb-2 text-xs font-semibold text-zinc-400">
              현재 목표 ({goals.length}개)
            </h3>
            {goals.length === 0 ? (
              <p className="rounded-xl border border-border-subtle bg-bg-base p-4 text-center text-xs text-zinc-500">
                등록된 목표가 없습니다. 아래에서 새 목표를 추가해 보세요.
              </p>
            ) : (
              <ul className="space-y-2">
                {goals.map((g) => (
                  <li
                    key={g.id}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                      editingId === g.id
                        ? 'border-accent-mint bg-accent-mintSoft/30'
                        : 'border-border-subtle bg-bg-base'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <HabitIcon
                        id={g.id}
                        icon={g.icon}
                        prohibited={g.prohibited}
                        className="h-8 w-8 text-lg"
                      />
                      <div>
                        <p className="text-sm font-semibold text-zinc-100">{g.name}</p>
                        <p className="text-[11px] text-zinc-400">
                          주 {g.targetDaysPerWeek}일 · {g.description}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(g)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-bg-hover hover:text-accent-mint"
                        aria-label={`${g.name} 수정`}
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (editingId === g.id) resetForm();
                          onDeleteGoal(g.id);
                        }}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-500/10 hover:text-rose-400"
                        aria-label={`${g.name} 삭제`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 목표 추가 / 수정 폼 */}
          <form
            onSubmit={handleSubmit}
            className="space-y-3.5 rounded-2xl border border-border-subtle bg-bg-base p-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-accent-mint">
                {editingId ? '목표 수정' : '새 목표 추가'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-zinc-400 hover:text-zinc-200"
                >
                  새로 추가 모드로
                </button>
              )}
            </div>

            {/* 아이콘 / 이모지 선택 */}
            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">
                아이콘 / 이모지 선택 (직접 입력 가능)
              </label>
              <div className="mb-2 flex items-center gap-2.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-strong bg-bg-surface text-xl">
                  <HabitIcon icon={icon || '🎯'} prohibited={prohibited} className="h-8 w-8" />
                </div>
                <input
                  type="text"
                  value={icon}
                  onChange={(e) => setIcon(e.target.value)}
                  maxLength={4}
                  placeholder="🎯"
                  className="w-24 rounded-xl border border-border-subtle bg-bg-surface px-3 py-2 text-center text-sm text-zinc-100 focus:border-accent-mint focus:outline-none"
                />
                <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-surface px-3 py-2 text-xs text-zinc-200">
                  <input
                    type="checkbox"
                    checked={prohibited}
                    onChange={(e) => setProhibited(e.target.checked)}
                    className="h-3.5 w-3.5 accent-rose-500"
                  />
                  금지 표시(🚫)
                </label>
              </div>

              <div className="grid grid-cols-10 gap-1.5 rounded-xl border border-border-subtle bg-bg-surface p-2">
                {PRESET_GOAL_ICONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setIcon(emoji)}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg text-base transition ${
                      icon === emoji
                        ? 'bg-accent-mintSoft ring-1 ring-accent-mint'
                        : 'hover:bg-bg-hover'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-zinc-400">목표 이름 *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="예: 금주, 무지출, 독서 30분"
                  className="w-full rounded-xl border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-zinc-100 focus:border-accent-mint focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-zinc-400">주간 목표 (일)</label>
                <select
                  value={targetDaysPerWeek}
                  onChange={(e) => setTargetDaysPerWeek(Number(e.target.value))}
                  className="w-full rounded-xl border border-border-subtle bg-bg-surface px-3 py-2 text-sm text-zinc-100 focus:border-accent-mint focus:outline-none"
                >
                  {[7, 6, 5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      주 {n}일
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-zinc-400">설명 (선택)</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="예: 더 건강한 생활 — 매일 금주 유지하기"
                className="w-full rounded-xl border border-border-subtle bg-bg-surface px-3 py-2 text-xs text-zinc-100 focus:border-accent-mint focus:outline-none"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-accent-mint px-4 py-2 text-xs font-bold text-black hover:bg-emerald-400"
              >
                <Plus className="h-3.5 w-3.5" />
                {editingId ? '목표 수정 저장' : '목표 추가'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
