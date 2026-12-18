(() => {
  "use strict";

  const STORAGE_KEY = "calendar_events_v1";
  const DIARY_STORAGE_KEY = "calendar_diaries_v1";
  const WEEKDAYS_KO = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
  const WEEKDAYS_SHORT_KO = ["일", "월", "화", "수", "목", "금", "토"];
  const VALID_COLORS = new Set(["indigo", "emerald", "amber", "rose"]);
  const WEATHER_ICONS = {
    "맑음": "☀️",
    "구름": "⛅",
    "흐림": "☁️",
    "비": "🌧️",
    "눈": "❄️",
  };
  const MAX_CELL_PREVIEWS = 2;

  // 매일 05~24시 2시간 단위 슬롯
  const TIME_SLOTS = [
    { startHour: 5, endHour: 7, label: "05:00 - 07:00", shortLabel: "05~07" },
    { startHour: 7, endHour: 9, label: "07:00 - 09:00", shortLabel: "07~09" },
    { startHour: 9, endHour: 11, label: "09:00 - 11:00", shortLabel: "09~11" },
    { startHour: 11, endHour: 13, label: "11:00 - 13:00", shortLabel: "11~13" },
    { startHour: 13, endHour: 15, label: "13:00 - 15:00", shortLabel: "13~15" },
    { startHour: 15, endHour: 17, label: "15:00 - 17:00", shortLabel: "15~17" },
    { startHour: 17, endHour: 19, label: "17:00 - 19:00", shortLabel: "17~19" },
    { startHour: 19, endHour: 21, label: "19:00 - 21:00", shortLabel: "19~21" },
    { startHour: 21, endHour: 23, label: "21:00 - 23:00", shortLabel: "21~23" },
    { startHour: 23, endHour: 24, label: "23:00 - 24:00", shortLabel: "23~24" },
  ];

  const els = {
    viewLabel: document.getElementById("current-view-label"),
    viewEventCount: document.getElementById("view-event-count"),
    viewBackControls: document.getElementById("view-back-controls"),
    backToMonthBtn: document.getElementById("back-to-month-btn"),
    backToWeekBtn: document.getElementById("back-to-week-btn"),
    openDiaryBtn: document.getElementById("open-diary-btn"),
    openDiaryLabel: document.getElementById("open-diary-label"),
    prevPeriodBtn: document.getElementById("prev-period-btn"),
    nextPeriodBtn: document.getElementById("next-period-btn"),
    todayBtn: document.getElementById("today-btn"),

    monthView: document.getElementById("month-view"),
    weekView: document.getElementById("week-view"),
    dayView: document.getElementById("day-view"),
    calendarGrid: document.getElementById("calendar-grid"),
    weekGrid: document.getElementById("week-grid"),
    dayDiaryPreview: document.getElementById("day-diary-preview"),
    dayTimeline: document.getElementById("day-timeline"),

    selectedWeekday: document.getElementById("selected-weekday"),
    selectedTodayBadge: document.getElementById("selected-today-badge"),
    selectedDateTitle: document.getElementById("selected-date-title"),
    dayItemCount: document.getElementById("day-item-count"),
    eventForm: document.getElementById("event-form"),
    eventInput: document.getElementById("event-input"),
    eventTime: document.getElementById("event-time"),
    colorDots: document.querySelectorAll(".color-dot"),
    eventList: document.getElementById("event-list"),
    emptyState: document.getElementById("empty-state"),

    diaryModal: document.getElementById("diary-modal"),
    diaryModalTitle: document.getElementById("diary-modal-title"),
    closeDiaryBtn: document.getElementById("close-diary-btn"),
    cancelDiaryBtn: document.getElementById("cancel-diary-btn"),
    deleteDiaryBtn: document.getElementById("delete-diary-btn"),
    diaryForm: document.getElementById("diary-form"),
    diaryDate: document.getElementById("diary-date"),
    diaryTitle: document.getElementById("diary-title"),
    diaryContent: document.getElementById("diary-content"),
    weatherBtns: document.querySelectorAll(".weather-btn"),
  };

  const now = new Date();
  const initialTodayKey = formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());
  const state = {
    viewMode: "month", // "month" | "week" | "day"
    viewYear: now.getFullYear(),
    viewMonth: now.getMonth(),
    weekStartKey: getWeekStartKey(initialTodayKey),
    selectedDateKey: initialTodayKey,
    selectedColor: "indigo",
    selectedWeather: "맑음",
    eventsByDate: loadObjectStorage(STORAGE_KEY),
    diariesByDate: loadObjectStorage(DIARY_STORAGE_KEY),
  };

  function formatDateKey(year, monthIndex, day) {
    const m = String(monthIndex + 1).padStart(2, "0");
    const d = String(day).padStart(2, "0");
    return `${year}-${m}-${d}`;
  }

  function parseDateKey(dateKey) {
    const [y, m, d] = dateKey.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(dateKey, deltaDays) {
    const d = parseDateKey(dateKey);
    d.setDate(d.getDate() + deltaDays);
    return formatDateKey(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function getWeekStartKey(dateKey) {
    const d = parseDateKey(dateKey);
    d.setDate(d.getDate() - d.getDay());
    return formatDateKey(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function getTodayKey() {
    const t = new Date();
    return formatDateKey(t.getFullYear(), t.getMonth(), t.getDate());
  }

  function loadObjectStorage(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveObjectStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // 저장소 용량 초과 또는 비활성화 환경에서는 조용히 무시
    }
  }

  function getDayEvents(dateKey) {
    const list = state.eventsByDate[dateKey];
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => {
      if (a.time && b.time) return a.time.localeCompare(b.time);
      if (a.time) return -1;
      if (b.time) return 1;
      return (a.createdAt || 0) - (b.createdAt || 0);
    });
  }

  function getSlotIndexForTime(timeStr) {
    if (!timeStr) return -1;
    const hour = Number(timeStr.split(":")[0]);
    if (Number.isNaN(hour) || hour < 5) return -1;
    return TIME_SLOTS.findIndex((slot) => hour >= slot.startHour && hour < slot.endHour);
  }

  function generateId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function sanitizeColor(color) {
    return VALID_COLORS.has(color) ? color : "indigo";
  }

  function countMonthEvents(year, monthIndex) {
    const prefix = `${year}-${String(monthIndex + 1).padStart(2, "0")}-`;
    let total = 0;
    for (const [key, list] of Object.entries(state.eventsByDate)) {
      if (key.startsWith(prefix) && Array.isArray(list)) {
        total += list.length;
      }
    }
    return total;
  }

  function countDateListEvents(dateKeys) {
    return dateKeys.reduce((sum, key) => sum + getDayEvents(key).length, 0);
  }

  function buildMonthCells(year, monthIndex) {
    const firstDayOfWeek = new Date(year, monthIndex, 1).getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, monthIndex, 0).getDate();

    const totalSlots = firstDayOfWeek + daysInMonth;
    const cellCount = totalSlots > 35 ? 42 : 35;

    const cells = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      const day = daysInPrevMonth - firstDayOfWeek + 1 + i;
      const prevDate = new Date(year, monthIndex - 1, day);
      cells.push({
        year: prevDate.getFullYear(),
        month: prevDate.getMonth(),
        day: prevDate.getDate(),
        isOutside: true,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({
        year,
        month: monthIndex,
        day,
        isOutside: false,
      });
    }

    const remaining = cellCount - cells.length;
    for (let day = 1; day <= remaining; day++) {
      const nextDate = new Date(year, monthIndex + 1, day);
      cells.push({
        year: nextDate.getFullYear(),
        month: nextDate.getMonth(),
        day: nextDate.getDate(),
        isOutside: true,
      });
    }

    return cells;
  }

  function createEventChip(item, includeTime = true) {
    const chip = document.createElement("div");
    chip.className = "event-chip";
    if (item.done) chip.classList.add("is-done");
    chip.dataset.color = sanitizeColor(item.color);

    const textSpan = document.createElement("span");
    textSpan.className = "event-chip-text";
    textSpan.textContent = includeTime && item.time ? `${item.time} ${item.text}` : item.text;
    chip.appendChild(textSpan);
    return chip;
  }

  function syncHeaderForViewMode() {
    const isMonth = state.viewMode === "month";
    const isWeek = state.viewMode === "week";
    const isDay = state.viewMode === "day";

    els.monthView.hidden = !isMonth;
    els.weekView.hidden = !isWeek;
    els.dayView.hidden = !isDay;

    els.viewBackControls.hidden = isMonth;
    els.backToWeekBtn.hidden = !isDay;
    els.openDiaryBtn.hidden = !isDay;

    if (isMonth) {
      els.prevPeriodBtn.setAttribute("aria-label", "이전 달");
      els.prevPeriodBtn.title = "이전 달";
      els.nextPeriodBtn.setAttribute("aria-label", "다음 달");
      els.nextPeriodBtn.title = "다음 달";
    } else if (isWeek) {
      els.prevPeriodBtn.setAttribute("aria-label", "이전 주");
      els.prevPeriodBtn.title = "이전 주";
      els.nextPeriodBtn.setAttribute("aria-label", "다음 주");
      els.nextPeriodBtn.title = "다음 주";
    } else {
      els.prevPeriodBtn.setAttribute("aria-label", "이전 날");
      els.prevPeriodBtn.title = "이전 날";
      els.nextPeriodBtn.setAttribute("aria-label", "다음 날");
      els.nextPeriodBtn.title = "다음 날";

      const hasDiary = Boolean(state.diariesByDate[state.selectedDateKey]);
      els.openDiaryBtn.classList.toggle("has-diary", hasDiary);
      els.openDiaryLabel.textContent = hasDiary ? "일기장 보기" : "일기장";
    }
  }

  function renderMonthView() {
    const { viewYear, viewMonth, selectedDateKey } = state;
    const todayKey = getTodayKey();

    els.viewLabel.textContent = `${viewYear}년 ${viewMonth + 1}월`;
    const monthTotal = countMonthEvents(viewYear, viewMonth);
    els.viewEventCount.textContent = monthTotal > 0 ? `일정 ${monthTotal}개` : "";

    const cells = buildMonthCells(viewYear, viewMonth);
    const fragment = document.createDocumentFragment();

    cells.forEach((cell, index) => {
      const dateKey = formatDateKey(cell.year, cell.month, cell.day);
      const dayOfWeek = index % 7;
      const isToday = dateKey === todayKey;
      const isSelected = dateKey === selectedDateKey;
      const events = getDayEvents(dateKey);
      const hasDiary = Boolean(state.diariesByDate[dateKey]);

      const cellEl = document.createElement("div");
      cellEl.className = "day-cell";
      cellEl.dataset.date = dateKey;
      cellEl.setAttribute("role", "gridcell");
      cellEl.setAttribute("tabindex", "0");
      cellEl.setAttribute(
        "aria-label",
        `${cell.year}년 ${cell.month + 1}월 ${cell.day}일${isToday ? " (오늘)" : ""}${events.length > 0 ? `, 일정 ${events.length}개` : ""}${hasDiary ? ", 일기 있음" : ""}`
      );
      cellEl.setAttribute("aria-selected", String(isSelected));

      if (cell.isOutside) cellEl.classList.add("is-outside");
      if (dayOfWeek === 0) cellEl.classList.add("is-sunday");
      if (dayOfWeek === 6) cellEl.classList.add("is-saturday");
      if (isToday) cellEl.classList.add("is-today");
      if (isSelected) cellEl.classList.add("is-selected");

      const topRow = document.createElement("div");
      topRow.className = "day-top";

      const numSpan = document.createElement("span");
      numSpan.className = "day-number";
      numSpan.textContent = String(cell.day);
      topRow.appendChild(numSpan);

      const topRight = document.createElement("div");
      topRight.className = "day-top-right";

      if (hasDiary) {
        const diaryDot = document.createElement("span");
        diaryDot.className = "diary-badge-dot";
        diaryDot.textContent = "📔";
        diaryDot.title = "일기 작성됨";
        diaryDot.setAttribute("aria-hidden", "true");
        topRight.appendChild(diaryDot);
      }

      if (isToday) {
        const marker = document.createElement("span");
        marker.className = "today-marker";
        marker.textContent = "오늘";
        topRight.appendChild(marker);
      }

      // 각 주(행)의 맨 앞 날짜(일요일)에 주별 캘린더 이동 버튼 추가
      if (dayOfWeek === 0) {
        const weekBtn = document.createElement("button");
        weekBtn.type = "button";
        weekBtn.className = "week-jump-btn";
        weekBtn.dataset.action = "open-week";
        weekBtn.dataset.weekStart = dateKey;
        weekBtn.textContent = "주간";
        weekBtn.title = "이 주의 주별 캘린더 보기";
        weekBtn.setAttribute("aria-label", `${cell.year}년 ${cell.month + 1}월 ${cell.day}일 주별 캘린더 보기`);
        topRight.appendChild(weekBtn);
      }

      if (topRight.childElementCount > 0) {
        topRow.appendChild(topRight);
      }

      cellEl.appendChild(topRow);

      if (events.length > 0) {
        const preview = document.createElement("div");
        preview.className = "day-events-preview";

        events.slice(0, MAX_CELL_PREVIEWS).forEach((item) => {
          preview.appendChild(createEventChip(item, true));
        });

        if (events.length > MAX_CELL_PREVIEWS) {
          const more = document.createElement("div");
          more.className = "event-more";
          more.textContent = `+${events.length - MAX_CELL_PREVIEWS}개 더`;
          preview.appendChild(more);
        }

        cellEl.appendChild(preview);

        const dots = document.createElement("div");
        dots.className = "day-dots";
        dots.setAttribute("aria-hidden", "true");
        events.slice(0, 3).forEach((item) => {
          const dot = document.createElement("span");
          dot.className = "day-dot";
          dot.dataset.color = sanitizeColor(item.color);
          dots.appendChild(dot);
        });
        cellEl.appendChild(dots);
      }

      fragment.appendChild(cellEl);
    });

    els.calendarGrid.replaceChildren(fragment);
  }

  function formatWeekRangeLabel(weekDays) {
    const start = parseDateKey(weekDays[0]);
    const end = parseDateKey(weekDays[6]);
    const sy = start.getFullYear();
    const sm = start.getMonth() + 1;
    const sd = start.getDate();
    const ey = end.getFullYear();
    const em = end.getMonth() + 1;
    const ed = end.getDate();

    if (sy !== ey) {
      return `${sy}년 ${sm}월 ${sd}일 – ${ey}년 ${em}월 ${ed}일`;
    }
    if (sm !== em) {
      return `${sy}년 ${sm}월 ${sd}일 – ${em}월 ${ed}일`;
    }
    return `${sy}년 ${sm}월 ${sd}일 – ${ed}일`;
  }

  function renderWeekView() {
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(state.weekStartKey, i));
    const todayKey = getTodayKey();

    els.viewLabel.textContent = formatWeekRangeLabel(weekDays);
    const weekTotal = countDateListEvents(weekDays);
    els.viewEventCount.textContent = weekTotal > 0 ? `일정 ${weekTotal}개` : "";

    const fragment = document.createDocumentFragment();

    // 헤더 행: 시간 코너 + 일~토 클릭 가능한 요일 헤더
    const corner = document.createElement("div");
    corner.className = "week-corner";
    corner.textContent = "시간";
    fragment.appendChild(corner);

    const dayEventsMap = new Map();
    weekDays.forEach((dateKey, colIdx) => {
      dayEventsMap.set(dateKey, getDayEvents(dateKey));
      const d = parseDateKey(dateKey);
      const isToday = dateKey === todayKey;
      const isSelected = dateKey === state.selectedDateKey;

      const headerBtn = document.createElement("button");
      headerBtn.type = "button";
      headerBtn.className = "week-header-btn";
      headerBtn.dataset.action = "open-day";
      headerBtn.dataset.date = dateKey;
      headerBtn.setAttribute(
        "aria-label",
        `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAYS_KO[colIdx]} 일간 캘린더 보기`
      );
      headerBtn.title = "클릭하여 일간(Daily) 보기";

      if (colIdx === 0) headerBtn.classList.add("is-sunday");
      if (colIdx === 6) headerBtn.classList.add("is-saturday");
      if (isToday) headerBtn.classList.add("is-today");
      if (isSelected) headerBtn.classList.add("is-selected");

      const nameSpan = document.createElement("span");
      nameSpan.className = "week-col-name";
      nameSpan.textContent = WEEKDAYS_SHORT_KO[colIdx];

      const dateSpan = document.createElement("span");
      dateSpan.className = "week-col-date";
      dateSpan.textContent = String(d.getDate());

      headerBtn.append(nameSpan, dateSpan);
      fragment.appendChild(headerBtn);
    });

    // 종일/05시 이전 일정 행
    const alldayLabel = document.createElement("div");
    alldayLabel.className = "week-time-label is-allday";
    alldayLabel.textContent = "종일";
    fragment.appendChild(alldayLabel);

    weekDays.forEach((dateKey) => {
      const slotEl = document.createElement("div");
      slotEl.className = "week-slot is-allday";
      if (dateKey === todayKey) slotEl.classList.add("is-today-col");
      slotEl.dataset.action = "select-slot";
      slotEl.dataset.date = dateKey;
      slotEl.dataset.time = "";

      const untimed = dayEventsMap.get(dateKey).filter((item) => getSlotIndexForTime(item.time) === -1);
      untimed.forEach((item) => slotEl.appendChild(createEventChip(item, true)));

      fragment.appendChild(slotEl);
    });

    // 05~24시 2시간 단위 행
    TIME_SLOTS.forEach((slot, slotIdx) => {
      const timeLabel = document.createElement("div");
      timeLabel.className = "week-time-label";
      timeLabel.textContent = slot.shortLabel;
      fragment.appendChild(timeLabel);

      weekDays.forEach((dateKey) => {
        const slotEl = document.createElement("div");
        slotEl.className = "week-slot";
        if (dateKey === todayKey) slotEl.classList.add("is-today-col");
        slotEl.dataset.action = "select-slot";
        slotEl.dataset.date = dateKey;
        slotEl.dataset.time = `${String(slot.startHour).padStart(2, "0")}:00`;

        const matches = dayEventsMap
          .get(dateKey)
          .filter((item) => getSlotIndexForTime(item.time) === slotIdx);

        matches.forEach((item) => slotEl.appendChild(createEventChip(item, true)));

        fragment.appendChild(slotEl);
      });
    });

    els.weekGrid.replaceChildren(fragment);
  }

  function renderDayView() {
    const dateKey = state.selectedDateKey;
    const d = parseDateKey(dateKey);
    const events = getDayEvents(dateKey);
    const diary = state.diariesByDate[dateKey];

    els.viewLabel.textContent = `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS_SHORT_KO[d.getDay()]})`;
    els.viewEventCount.textContent = events.length > 0 ? `일정 ${events.length}개` : "";

    // 일기장 미리보기 배너
    if (diary) {
      els.dayDiaryPreview.hidden = false;
      const body = document.createElement("div");
      body.className = "day-diary-preview-body";

      const meta = document.createElement("div");
      meta.className = "day-diary-meta";
      const icon = WEATHER_ICONS[diary.weather] || "📝";
      meta.textContent = `${icon} ${diary.weather || "맑음"} · 일기장 기록됨`;

      const title = document.createElement("h3");
      title.className = "day-diary-title";
      title.textContent = diary.title;

      const snippet = document.createElement("p");
      snippet.className = "day-diary-snippet";
      snippet.textContent = diary.content;

      body.append(meta, title, snippet);

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "day-diary-edit-btn";
      editBtn.textContent = "수정";
      editBtn.addEventListener("click", () => openDiaryModal(dateKey));

      els.dayDiaryPreview.replaceChildren(body, editBtn);
    } else {
      els.dayDiaryPreview.hidden = true;
      els.dayDiaryPreview.replaceChildren();
    }

    // 05~24시 2시간 단위 타임라인
    const fragment = document.createDocumentFragment();

    const buildTimelineRow = (labelText, slotTime, rowEvents) => {
      const row = document.createElement("div");
      row.className = "day-time-row";

      const label = document.createElement("div");
      label.className = "day-time-label";
      label.textContent = labelText;

      const slotEl = document.createElement("div");
      slotEl.className = "day-time-slot";
      slotEl.dataset.action = "select-slot";
      slotEl.dataset.date = dateKey;
      slotEl.dataset.time = slotTime;

      if (rowEvents.length > 0) {
        rowEvents.forEach((item) => slotEl.appendChild(createEventChip(item, true)));
      } else {
        const placeholder = document.createElement("span");
        placeholder.className = "day-slot-placeholder";
        placeholder.textContent = "일정 없음 (클릭해 시간 선택)";
        slotEl.appendChild(placeholder);
      }

      row.append(label, slotEl);
      return row;
    };

    const untimed = events.filter((item) => getSlotIndexForTime(item.time) === -1);
    fragment.appendChild(buildTimelineRow("종일 / 메모", "", untimed));

    TIME_SLOTS.forEach((slot, slotIdx) => {
      const slotTime = `${String(slot.startHour).padStart(2, "0")}:00`;
      const rowEvents = events.filter((item) => getSlotIndexForTime(item.time) === slotIdx);
      fragment.appendChild(buildTimelineRow(slot.label, slotTime, rowEvents));
    });

    els.dayTimeline.replaceChildren(fragment);
  }

  function renderDetailPanel() {
    const { selectedDateKey } = state;
    const dateObj = parseDateKey(selectedDateKey);
    const todayKey = getTodayKey();
    const events = getDayEvents(selectedDateKey);

    els.selectedWeekday.textContent = WEEKDAYS_KO[dateObj.getDay()];
    els.selectedTodayBadge.hidden = selectedDateKey !== todayKey;
    els.selectedDateTitle.textContent = `${dateObj.getFullYear()}년 ${dateObj.getMonth() + 1}월 ${dateObj.getDate()}일`;
    els.dayItemCount.textContent = `${events.length}개`;

    if (events.length === 0) {
      els.eventList.replaceChildren();
      els.emptyState.hidden = false;
      return;
    }

    els.emptyState.hidden = true;
    const fragment = document.createDocumentFragment();

    events.forEach((item) => {
      const color = sanitizeColor(item.color);
      const li = document.createElement("li");
      li.className = "event-item";
      if (item.done) li.classList.add("is-done");

      const checkBtn = document.createElement("button");
      checkBtn.type = "button";
      checkBtn.className = "event-check-btn";
      checkBtn.dataset.action = "toggle";
      checkBtn.dataset.id = item.id;
      checkBtn.dataset.color = color;
      checkBtn.setAttribute("aria-label", item.done ? "완료 취소" : "완료 표시");
      checkBtn.setAttribute("aria-pressed", String(Boolean(item.done)));

      if (item.done) {
        checkBtn.innerHTML =
          '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
      }

      const body = document.createElement("div");
      body.className = "event-body";

      const textP = document.createElement("p");
      textP.className = "event-text";
      textP.textContent = item.text;
      body.appendChild(textP);

      if (item.time) {
        const timeSpan = document.createElement("span");
        timeSpan.className = "event-time-badge";
        timeSpan.textContent = item.time;
        body.appendChild(timeSpan);
      }

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "delete-btn";
      delBtn.dataset.action = "delete";
      delBtn.dataset.id = item.id;
      delBtn.setAttribute("aria-label", `${item.text} 삭제`);
      delBtn.title = "삭제";
      delBtn.innerHTML =
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

      li.append(checkBtn, body, delBtn);
      fragment.appendChild(li);
    });

    els.eventList.replaceChildren(fragment);
  }

  function renderAll() {
    syncHeaderForViewMode();
    if (state.viewMode === "month") {
      renderMonthView();
    } else if (state.viewMode === "week") {
      renderWeekView();
    } else {
      renderDayView();
    }
    renderDetailPanel();
  }

  function syncDateContext(dateKey) {
    const parsed = parseDateKey(dateKey);
    state.selectedDateKey = dateKey;
    state.viewYear = parsed.getFullYear();
    state.viewMonth = parsed.getMonth();
    state.weekStartKey = getWeekStartKey(dateKey);
  }

  function shiftPeriod(delta) {
    if (state.viewMode === "month") {
      const next = new Date(state.viewYear, state.viewMonth + delta, 1);
      state.viewYear = next.getFullYear();
      state.viewMonth = next.getMonth();
      renderMonthView();
    } else if (state.viewMode === "week") {
      state.weekStartKey = addDays(state.weekStartKey, delta * 7);
      const d = parseDateKey(state.weekStartKey);
      state.viewYear = d.getFullYear();
      state.viewMonth = d.getMonth();
      renderWeekView();
    } else {
      syncDateContext(addDays(state.selectedDateKey, delta));
      renderAll();
    }
  }

  function goToToday() {
    const todayKey = getTodayKey();
    syncDateContext(todayKey);
    renderAll();
  }

  function openWeekView(weekStartKey) {
    state.viewMode = "week";
    state.weekStartKey = weekStartKey;
    const weekStart = parseDateKey(weekStartKey);
    const weekEnd = parseDateKey(addDays(weekStartKey, 6));
    const currentSelected = parseDateKey(state.selectedDateKey);

    // 현재 선택 날짜가 해당 주 밖에 있으면 주의 첫날(일요일)을 선택
    if (currentSelected < weekStart || currentSelected > weekEnd) {
      state.selectedDateKey = weekStartKey;
    }
    state.viewYear = weekStart.getFullYear();
    state.viewMonth = weekStart.getMonth();
    renderAll();
  }

  function openDayView(dateKey) {
    state.viewMode = "day";
    syncDateContext(dateKey);
    renderAll();
  }

  function selectDate(dateKey) {
    syncDateContext(dateKey);
    renderAll();
  }

  function addEvent(text, time, color) {
    const trimmed = text.trim();
    if (!trimmed) return;

    const key = state.selectedDateKey;
    const current = Array.isArray(state.eventsByDate[key]) ? state.eventsByDate[key] : [];
    state.eventsByDate[key] = [
      ...current,
      {
        id: generateId(),
        text: trimmed,
        time: time || "",
        color: sanitizeColor(color),
        done: false,
        createdAt: Date.now(),
      },
    ];
    saveObjectStorage(STORAGE_KEY, state.eventsByDate);
    renderAll();
  }

  function toggleEvent(id) {
    const key = state.selectedDateKey;
    const current = state.eventsByDate[key];
    if (!Array.isArray(current)) return;

    state.eventsByDate[key] = current.map((item) =>
      item.id === id ? { ...item, done: !item.done } : item
    );
    saveObjectStorage(STORAGE_KEY, state.eventsByDate);
    renderAll();
  }

  function deleteEvent(id) {
    const key = state.selectedDateKey;
    const current = state.eventsByDate[key];
    if (!Array.isArray(current)) return;

    const filtered = current.filter((item) => item.id !== id);
    if (filtered.length > 0) {
      state.eventsByDate[key] = filtered;
    } else {
      delete state.eventsByDate[key];
    }
    saveObjectStorage(STORAGE_KEY, state.eventsByDate);
    renderAll();
  }

  // 일기장 모달 제어
  function setWeatherSelection(weather) {
    const target = WEATHER_ICONS[weather] ? weather : "맑음";
    state.selectedWeather = target;
    els.weatherBtns.forEach((btn) => {
      const active = btn.dataset.weather === target;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", String(active));
    });
  }

  function populateDiaryForm(dateKey) {
    const existing = state.diariesByDate[dateKey];
    els.diaryDate.value = dateKey;
    if (existing) {
      els.diaryModalTitle.textContent = "일기장 수정";
      setWeatherSelection(existing.weather);
      els.diaryTitle.value = existing.title || "";
      els.diaryContent.value = existing.content || "";
      els.deleteDiaryBtn.hidden = false;
    } else {
      els.diaryModalTitle.textContent = "오늘의 일기장";
      setWeatherSelection("맑음");
      els.diaryTitle.value = "";
      els.diaryContent.value = "";
      els.deleteDiaryBtn.hidden = true;
    }
  }

  function openDiaryModal(dateKey = state.selectedDateKey) {
    populateDiaryForm(dateKey);
    els.diaryModal.hidden = false;
    els.diaryTitle.focus();
  }

  function closeDiaryModal() {
    els.diaryModal.hidden = true;
  }

  function saveDiary(event) {
    event.preventDefault();
    const dateKey = els.diaryDate.value;
    const title = els.diaryTitle.value.trim();
    const content = els.diaryContent.value.trim();
    if (!dateKey || !title || !content) return;

    state.diariesByDate[dateKey] = {
      date: dateKey,
      weather: state.selectedWeather,
      title,
      content,
      updatedAt: Date.now(),
    };
    saveObjectStorage(DIARY_STORAGE_KEY, state.diariesByDate);
    syncDateContext(dateKey);
    closeDiaryModal();
    renderAll();
  }

  function deleteDiary() {
    const dateKey = els.diaryDate.value;
    if (!dateKey || !state.diariesByDate[dateKey]) return;

    delete state.diariesByDate[dateKey];
    saveObjectStorage(DIARY_STORAGE_KEY, state.diariesByDate);
    closeDiaryModal();
    renderAll();
  }

  // 이벤트 바인딩
  els.prevPeriodBtn.addEventListener("click", () => shiftPeriod(-1));
  els.nextPeriodBtn.addEventListener("click", () => shiftPeriod(1));
  els.todayBtn.addEventListener("click", goToToday);

  els.backToMonthBtn.addEventListener("click", () => {
    state.viewMode = "month";
    renderAll();
  });

  els.backToWeekBtn.addEventListener("click", () => {
    state.viewMode = "week";
    renderAll();
  });

  els.openDiaryBtn.addEventListener("click", () => openDiaryModal(state.selectedDateKey));

  els.calendarGrid.addEventListener("click", (event) => {
    const weekBtn = event.target.closest('[data-action="open-week"]');
    if (weekBtn && weekBtn.dataset.weekStart) {
      event.stopPropagation();
      openWeekView(weekBtn.dataset.weekStart);
      return;
    }

    const cell = event.target.closest(".day-cell");
    if (!cell || !cell.dataset.date) return;
    selectDate(cell.dataset.date);
  });

  els.calendarGrid.addEventListener("keydown", (event) => {
    if (event.target.closest('[data-action="open-week"]')) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    const cell = event.target.closest(".day-cell");
    if (!cell || !cell.dataset.date) return;
    event.preventDefault();
    selectDate(cell.dataset.date);
  });

  els.weekGrid.addEventListener("click", (event) => {
    const headerBtn = event.target.closest('[data-action="open-day"]');
    if (headerBtn && headerBtn.dataset.date) {
      openDayView(headerBtn.dataset.date);
      return;
    }

    const slot = event.target.closest('[data-action="select-slot"]');
    if (!slot || !slot.dataset.date) return;
    syncDateContext(slot.dataset.date);
    renderWeekView();
    renderDetailPanel();
    els.eventTime.value = slot.dataset.time || "";
    els.eventInput.focus();
  });

  els.dayTimeline.addEventListener("click", (event) => {
    const slot = event.target.closest('[data-action="select-slot"]');
    if (!slot) return;
    els.eventTime.value = slot.dataset.time || "";
    els.eventInput.focus();
  });

  els.colorDots.forEach((dot) => {
    dot.addEventListener("click", () => {
      state.selectedColor = sanitizeColor(dot.dataset.color);
      els.colorDots.forEach((btn) => {
        const active = btn === dot;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-checked", String(active));
      });
    });
  });

  els.eventForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addEvent(els.eventInput.value, els.eventTime.value, state.selectedColor);
    els.eventInput.value = "";
    els.eventTime.value = "";
    els.eventInput.focus();
  });

  els.eventList.addEventListener("click", (event) => {
    const actionBtn = event.target.closest("[data-action]");
    if (!actionBtn) return;

    const { action, id } = actionBtn.dataset;
    if (!id) return;

    if (action === "toggle") {
      toggleEvent(id);
    } else if (action === "delete") {
      deleteEvent(id);
    }
  });

  // 일기장 모달 이벤트
  els.weatherBtns.forEach((btn) => {
    btn.addEventListener("click", () => setWeatherSelection(btn.dataset.weather));
  });

  els.diaryDate.addEventListener("change", () => {
    if (els.diaryDate.value) {
      populateDiaryForm(els.diaryDate.value);
    }
  });

  els.diaryForm.addEventListener("submit", saveDiary);
  els.deleteDiaryBtn.addEventListener("click", deleteDiary);
  els.closeDiaryBtn.addEventListener("click", closeDiaryModal);
  els.cancelDiaryBtn.addEventListener("click", closeDiaryModal);

  els.diaryModal.addEventListener("click", (event) => {
    if (event.target === els.diaryModal) {
      closeDiaryModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.diaryModal.hidden) {
      closeDiaryModal();
    }
  });

  // 초기 렌더링
  renderAll();
})();
