import React, { useMemo, useState } from 'react';
import { FileDown, X } from 'lucide-react';
import { MOOD_META } from '../../services/analyticsService';
import { DailyLog, HabitCategory, HabitGoal } from '../../types';
import { parseDateKey, WEEKDAYS_FULL_KO } from '../../utils/dateUtils';

interface DiaryPdfModalProps {
  isOpen: boolean;
  initialDate: string;
  dailyLogs: Record<string, DailyLog>;
  habitCategories: HabitCategory[];
  goals: HabitGoal[];
  onClose: () => void;
}

export const DiaryPdfModal: React.FC<DiaryPdfModalProps> = ({
  isOpen,
  initialDate,
  dailyLogs,
  habitCategories,
  goals,
  onClose,
}) => {
  const [startDate, setStartDate] = useState(initialDate);
  const [endDate, setEndDate] = useState(initialDate);
  const [includePhotos, setIncludePhotos] = useState(true);

  const habitMap = useMemo(() => {
    const map = new Map<string, { name: string; icon: string }>();
    for (const cat of habitCategories) {
      for (const item of cat.items) {
        map.set(item.id, { name: item.name, icon: item.icon });
      }
    }
    return map;
  }, [habitCategories]);

  const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);

  const matchedLogs = useMemo(() => {
    if (!startDate || !endDate || startDate > endDate) return [];
    return Object.keys(dailyLogs)
      .filter((d) => d >= startDate && d <= endDate)
      .sort()
      .map((d) => dailyLogs[d]);
  }, [dailyLogs, startDate, endDate]);

  if (!isOpen) return null;

  const handleExport = (e: React.FormEvent) => {
    e.preventDefault();
    if (matchedLogs.length === 0) return;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument;
    if (!doc) {
      iframe.remove();
      return;
    }

    doc.open();
    doc.write(`<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <title>mydong_diary (${startDate} ~ ${endDate})</title>
  <style>
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Pretendard Variable', Pretendard, -apple-system, 'Segoe UI', 'Noto Sans KR', sans-serif;
      color: #111827;
      line-height: 1.65;
    }
    .header {
      border-bottom: 2px solid #10b981;
      padding-bottom: 8px;
      margin-bottom: 18px;
    }
    .header h1 { margin: 0; font-size: 20px; }
    .header p { margin: 4px 0 0; font-size: 12px; color: #4b5563; }
    .entry {
      break-inside: avoid;
      page-break-inside: avoid;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 14px 16px;
      margin-bottom: 16px;
    }
    .entry-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }
    .entry-date { font-size: 15px; font-weight: 700; }
    .entry-mood {
      font-size: 12px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      background: #f3f4f6;
    }
    .chips { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0; }
    .chip {
      font-size: 11px;
      background: #f3f4f6;
      border-radius: 999px;
      padding: 2px 8px;
    }
    .metrics { font-size: 11.5px; color: #374151; margin: 6px 0; }
    .memo {
      margin: 8px 0 0;
      font-size: 13px;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .photos {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      margin-top: 10px;
    }
    .photos img {
      width: 100%;
      height: 110px;
      object-fit: cover;
      border-radius: 6px;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>mydong_diary</h1>
    <p>기간: ${startDate} ~ ${endDate} · 총 ${matchedLogs.length}일 기록</p>
  </div>
</body>
</html>`);
    doc.close();

    matchedLogs.forEach((log) => {
      const d = parseDateKey(log.date);
      const moodMeta = MOOD_META[log.mood];
      const section = doc.createElement('section');
      section.className = 'entry';

      const top = doc.createElement('div');
      top.className = 'entry-top';
      const dateEl = doc.createElement('div');
      dateEl.className = 'entry-date';
      dateEl.textContent = `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS_FULL_KO[d.getDay()]}) ${log.time}`;
      const moodEl = doc.createElement('div');
      moodEl.className = 'entry-mood';
      moodEl.textContent = `${moodMeta.emoji} ${moodMeta.label}`;
      top.append(dateEl, moodEl);
      section.appendChild(top);

      if (log.completedGoalIds.length > 0 || log.activityIds.length > 0) {
        const chips = doc.createElement('div');
        chips.className = 'chips';
        log.completedGoalIds.forEach((gid) => {
          const g = goalMap.get(gid);
          if (!g) return;
          const span = doc.createElement('span');
          span.className = 'chip';
          span.textContent = `${g.icon} 목표: ${g.name}`;
          chips.appendChild(span);
        });
        log.activityIds.forEach((aid) => {
          const h = habitMap.get(aid);
          if (!h) return;
          const span = doc.createElement('span');
          span.className = 'chip';
          span.textContent = `${h.icon} ${h.name}`;
          chips.appendChild(span);
        });
        section.appendChild(chips);
      }

      const metrics = doc.createElement('div');
      metrics.className = 'metrics';
      metrics.textContent = `스트레스 ${log.metrics?.stress ?? '-'}/5 · 수면 품질 ${log.metrics?.sleepQuality ?? '-'}/5 · 식품 건강도 ${log.metrics?.foodHealth ?? '-'}/5`;
      section.appendChild(metrics);

      if (log.memo) {
        const memoEl = doc.createElement('p');
        memoEl.className = 'memo';
        memoEl.textContent = log.memo;
        section.appendChild(memoEl);
      }

      if (includePhotos && log.photos.length > 0) {
        const photosEl = doc.createElement('div');
        photosEl.className = 'photos';
        log.photos.forEach((src) => {
          const img = doc.createElement('img');
          img.src = src;
          photosEl.appendChild(img);
        });
        section.appendChild(photosEl);
      }

      doc.body.appendChild(section);
    });

    onClose();
    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => iframe.remove(), 60000);
      }
    }, 150);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
          <div className="flex items-center gap-2">
            <FileDown className="h-5 w-5 text-accent-mint" />
            <h2 className="text-base font-semibold text-zinc-100">mydong_diary PDF 저장</h2>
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

        <form onSubmit={handleExport} className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">시작 날짜</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-bg-base px-3 py-2 text-xs text-zinc-100 focus:border-accent-mint focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">끝 날짜</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-bg-base px-3 py-2 text-xs text-zinc-100 focus:border-accent-mint focus:outline-none"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border-subtle bg-bg-base px-3.5 py-2.5 text-xs text-zinc-200">
            <span>첨부된 사진도 PDF에 함께 포함</span>
            <input
              type="checkbox"
              checked={includePhotos}
              onChange={(e) => setIncludePhotos(e.target.checked)}
              className="h-4 w-4 accent-emerald-500"
            />
          </label>

          <p className="text-xs text-zinc-400">
            {startDate > endDate
              ? '시작 날짜가 끝 날짜보다 늦습니다.'
              : matchedLogs.length === 0
                ? '선택한 기간에 저장된 일기가 없습니다.'
                : `총 ${matchedLogs.length}일치 일기를 PDF로 내보낼 수 있습니다.`}
          </p>

          <p className="text-[11px] text-zinc-500">
            저장 버튼을 누르면 인쇄 창이 열립니다. 대상을 &apos;PDF로 저장&apos;으로 선택해 저장하세요.
          </p>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border-subtle px-4 py-2 text-xs text-zinc-300 hover:bg-bg-hover"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={matchedLogs.length === 0}
              className="rounded-xl bg-accent-mint px-4 py-2 text-xs font-bold text-black hover:bg-emerald-400 disabled:opacity-40"
            >
              PDF 저장
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
