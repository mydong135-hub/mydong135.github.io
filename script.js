(() => {
  "use strict";

  /* ============================================================
     내 캘린더 v2
     - 로그인 기반 (사용자 수 제한 없음), 계정별 데이터 분리
     - 월 - 주 - 일 구조, 일과는 05:00~24:00 (새벽 시간 제외)
     - 일별 화면: 일기(하루 최대 3개) + 매일 To-Do List
     - 기념일·약속 알람 (페이지가 열려 있을 때 동작)
     - 현재는 Supabase 연결 전이라 계정/데이터는 이 기기에만 저장됨
     ============================================================ */

  const ACCOUNTS_KEY = "calendar_accounts_v2";
  const SESSION_KEY = "calendar_session_v2";
  const LEGACY_MIGRATED_KEY = "calendar_legacy_migrated_v2";
  const LEGACY_EVENTS_KEY = "calendar_events_v1";
  const LEGACY_DIARIES_KEY = "calendar_diaries_v1";
  const DATA_KEY_PREFIX = "calendar_data_v2:";
  const MAX_DIARIES_PER_DAY = 3;
  const ALARM_CHECK_INTERVAL_MS = 30 * 1000;
  const ALARM_GRACE_MS = 60 * 60 * 1000; // 일정 시작 후 1시간까지만 늦은 알람 허용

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
  const MOOD_ICONS = {
    "최고": "😄",
    "좋음": "🙂",
    "보통": "😐",
    "별로": "🙁",
    "최악": "😖",
  };
  const EVENT_TYPES = {
    schedule: { label: "일정", icon: "" },
    anniversary: { label: "기념일", icon: "🎂" },
    appointment: { label: "약속", icon: "🤝" },
  };
  const REMINDERS = {
    "": { label: "알림 없음", offsetMs: null },
    at: { label: "정시", offsetMs: 0 },
    "10m": { label: "10분 전", offsetMs: 10 * 60 * 1000 },
    "1h": { label: "1시간 전", offsetMs: 60 * 60 * 1000 },
    "1d": { label: "하루 전", offsetMs: 24 * 60 * 60 * 1000 },
  };
  const MAX_CELL_PREVIEWS = 2;

  // 매일 05~24시 2시간 단위 슬롯 (새벽 00~05시는 일과에서 제외)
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
    authScreen: document.getElementById("auth-screen"),
    authTabLogin: document.getElementById("auth-tab-login"),
    authTabRegister: document.getElementById("auth-tab-register"),
    authError: document.getElementById("auth-error"),
    loginForm: document.getElementById("login-form"),
    loginEmail: document.getElementById("login-email"),
    loginPassword: document.getElementById("login-password"),
    registerForm: document.getElementById("register-form"),
    registerName: document.getElementById("register-name"),
    registerEmail: document.getElementById("register-email"),
    registerPassword: document.getElementById("register-password"),
    registerPasswordConfirm: document.getElementById("register-password-confirm"),

    appShell: document.getElementById("app-shell"),
    currentUserName: document.getElementById("current-user-name"),
    currentUserEmail: document.getElementById("current-user-email"),
    logoutBtn: document.getElementById("logout-btn"),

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
    periodUnitLabel: document.getElementById("period-unit-label"),

    monthView: document.getElementById("month-view"),
    weekView: document.getElementById("week-view"),
    dayView: document.getElementById("day-view"),
    calendarGrid: document.getElementById("calendar-grid"),
    weekGrid: document.getElementById("week-grid"),
    dayTimeline: document.getElementById("day-timeline"),

    diaryCountLabel: document.getElementById("diary-count-label"),
    newDiaryBtn: document.getElementById("new-diary-btn"),
    dayDiaryList: document.getElementById("day-diary-list"),
    dayDiaryEmpty: document.getElementById("day-diary-empty"),
    diaryPdfBtn: document.getElementById("diary-pdf-btn"),

    todoCountLabel: document.getElementById("todo-count-label"),
    todoForm: document.getElementById("todo-form"),
    todoInput: document.getElementById("todo-input"),
    todoList: document.getElementById("todo-list"),
    todoEmpty: document.getElementById("todo-empty"),
    todoSaveStatus: document.getElementById("todo-save-status"),
    todoSaveBtn: document.getElementById("todo-save-btn"),

    selectedWeekday: document.getElementById("selected-weekday"),
    selectedTodayBadge: document.getElementById("selected-today-badge"),
    selectedDateTitle: document.getElementById("selected-date-title"),
    dayItemCount: document.getElementById("day-item-count"),
    eventForm: document.getElementById("event-form"),
    eventInput: document.getElementById("event-input"),
    eventTime: document.getElementById("event-time"),
    eventType: document.getElementById("event-type"),
    eventReminder: document.getElementById("event-reminder"),
    colorDots: document.querySelectorAll("#event-form .color-dot"),
    eventList: document.getElementById("event-list"),
    emptyState: document.getElementById("empty-state"),

    diaryModal: document.getElementById("diary-modal"),
    diaryModalTitle: document.getElementById("diary-modal-title"),
    closeDiaryBtn: document.getElementById("close-diary-btn"),
    cancelDiaryBtn: document.getElementById("cancel-diary-btn"),
    deleteDiaryBtn: document.getElementById("delete-diary-btn"),
    diaryForm: document.getElementById("diary-form"),
    diaryDate: document.getElementById("diary-date"),
    diaryDateHint: document.getElementById("diary-date-hint"),
    diaryTitle: document.getElementById("diary-title"),
    diaryContent: document.getElementById("diary-content"),
    weatherBtns: document.querySelectorAll(".weather-btn"),
    moodBtns: document.querySelectorAll(".mood-btn"),

    pdfModal: document.getElementById("pdf-modal"),
    closePdfBtn: document.getElementById("close-pdf-btn"),
    cancelPdfBtn: document.getElementById("cancel-pdf-btn"),
    pdfForm: document.getElementById("pdf-form"),
    pdfStartDate: document.getElementById("pdf-start-date"),
    pdfEndDate: document.getElementById("pdf-end-date"),
    pdfRangeSummary: document.getElementById("pdf-range-summary"),
    pdfExportBtn: document.getElementById("pdf-export-btn"),

    eventModal: document.getElementById("event-modal"),
    closeEventBtn: document.getElementById("close-event-btn"),
    cancelEventBtn: document.getElementById("cancel-event-btn"),
    deleteEventBtn: document.getElementById("delete-event-btn"),
    eventEditForm: document.getElementById("event-edit-form"),
    editEventText: document.getElementById("edit-event-text"),
    editEventDate: document.getElementById("edit-event-date"),
    editEventTime: document.getElementById("edit-event-time"),
    editEventType: document.getElementById("edit-event-type"),
    editEventReminder: document.getElementById("edit-event-reminder"),
    editEventDone: document.getElementById("edit-event-done"),
    editColorDots: document.querySelectorAll(".edit-color-dot"),

    toastRegion: document.getElementById("toast-region"),
  };

  const state = {
    currentUser: null, // { id, name, email }
    data: emptyData(), // { eventsByDate, diariesByDate, todosByDate }
    viewMode: "month", // "month" | "week" | "day"
    viewYear: 0,
    viewMonth: 0,
    weekStartKey: "",
    selectedDateKey: "",
    selectedColor: "indigo",
    selectedWeather: "맑음",
    selectedMood: "보통",
    editingDiary: null, // { dateKey, id } | null (새 일기)
    editingEvent: null, // { dateKey, id } | null
    editSelectedColor: "indigo",
    // To-Do는 명시적 저장: 화면(state.data)은 초안, 아래는 마지막으로 저장된 상태.
    persistedTodosByDate: {},
    dirtyTodoDates: new Set(),
    modalReturnFocus: null,
    alarmTimerId: null,
  };

  function emptyData() {
    return { eventsByDate: {}, diariesByDate: {}, todosByDate: {} };
  }

  function resetViewToToday() {
    const todayKey = getTodayKey();
    const now = new Date();
    state.viewMode = "month";
    state.viewYear = now.getFullYear();
    state.viewMonth = now.getMonth();
    state.weekStartKey = getWeekStartKey(todayKey);
    state.selectedDateKey = todayKey;
  }

  /* ---------- 날짜 유틸 ---------- */

  function formatDateKey(year, monthIndex, day) {
    const m = String(monthIndex + 1).padStart(2, "0");
    const d = String(day).padStart(2, "0");
    return `${year}-${m}-${d}`;
  }

  function isValidDateKey(dateKey) {
    if (typeof dateKey !== "string") return false;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
    if (!match) return false;
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    const date = new Date(y, m - 1, d);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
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

  function formatDateKeyKo(dateKey) {
    const d = parseDateKey(dateKey);
    return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
  }

  /* ---------- 저장소 ---------- */

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed === null || parsed === undefined ? fallback : parsed;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      showToast("저장에 실패했어요. 브라우저 저장 공간이 가득 찼거나 저장이 차단된 상태일 수 있습니다.", 6000);
      return false;
    }
  }

  function dataKeyFor(userId) {
    return `${DATA_KEY_PREFIX}${userId}`;
  }

  function cloneTodosByDate(todosByDate) {
    return JSON.parse(JSON.stringify(todosByDate || {}));
  }

  // 일정·일기 등 다른 저장이 미저장 To-Do 초안까지 함께 저장하지 않도록,
  // 직렬화할 때는 항상 마지막으로 저장된 To-Do 상태를 사용한다.
  // To-Do 초안은 saveTodos()를 눌렀을 때만 persistedTodosByDate로 승격된다.
  function saveData() {
    if (!state.currentUser) return false;
    return saveJSON(dataKeyFor(state.currentUser.id), {
      version: 2,
      eventsByDate: state.data.eventsByDate,
      diariesByDate: state.data.diariesByDate,
      todosByDate: state.persistedTodosByDate,
    });
  }

  /* ---------- 데이터 정규화 (손상된 항목이 렌더링을 깨뜨리지 않도록) ---------- */

  function generateId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function sanitizeColor(color) {
    return VALID_COLORS.has(color) ? color : "indigo";
  }

  function asTrimmedString(value, maxLength) {
    if (typeof value !== "string") return "";
    const trimmed = value.trim();
    return maxLength ? trimmed.slice(0, maxLength) : trimmed;
  }

  function asTimestamp(value) {
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
  }

  function normalizeEvent(item) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const text = asTrimmedString(item.text, 120);
    if (!text) return null;
    const time =
      typeof item.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(item.time) ? item.time : "";
    return {
      id: typeof item.id === "string" && item.id ? item.id : generateId(),
      text,
      time,
      color: sanitizeColor(item.color),
      done: item.done === true,
      createdAt: asTimestamp(item.createdAt),
      type: Object.prototype.hasOwnProperty.call(EVENT_TYPES, item.type) ? item.type : "schedule",
      reminder:
        typeof item.reminder === "string" &&
        Object.prototype.hasOwnProperty.call(REMINDERS, item.reminder)
          ? item.reminder
          : "",
      notifiedKey: typeof item.notifiedKey === "string" ? item.notifiedKey : "",
    };
  }

  function normalizeDiary(item, dateKey) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const title = asTrimmedString(item.title, 100);
    const content = typeof item.content === "string" ? item.content.trim() : "";
    if (!title && !content) return null;
    return {
      id: typeof item.id === "string" && item.id ? item.id : generateId(),
      date: dateKey,
      weather: WEATHER_ICONS[item.weather] ? item.weather : "맑음",
      mood: MOOD_ICONS[item.mood] ? item.mood : "",
      title,
      content,
      createdAt: asTimestamp(item.createdAt) || asTimestamp(item.updatedAt),
      updatedAt: asTimestamp(item.updatedAt),
    };
  }

  function normalizeTodo(item) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const text = asTrimmedString(item.text, 120);
    if (!text) return null;
    return {
      id: typeof item.id === "string" && item.id ? item.id : generateId(),
      text,
      done: item.done === true,
      createdAt: asTimestamp(item.createdAt),
    };
  }

  function normalizeByDate(raw, normalizeItem, maxPerDay) {
    const result = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return result;
    for (const [dateKey, list] of Object.entries(raw)) {
      if (!isValidDateKey(dateKey) || !Array.isArray(list)) continue;
      const items = [];
      for (const item of list) {
        const normalized = normalizeItem(item, dateKey);
        if (normalized) items.push(normalized);
        if (maxPerDay && items.length >= maxPerDay) break;
      }
      if (items.length > 0) result[dateKey] = items;
    }
    return result;
  }

  function normalizeData(raw) {
    const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    return {
      eventsByDate: normalizeByDate(source.eventsByDate, normalizeEvent, 0),
      diariesByDate: normalizeByDate(source.diariesByDate, normalizeDiary, MAX_DIARIES_PER_DAY),
      todosByDate: normalizeByDate(source.todosByDate, normalizeTodo, 0),
    };
  }

  function normalizeAccounts(raw) {
    const users = raw && Array.isArray(raw.users) ? raw.users : [];
    return users.filter(
      (user) =>
        user &&
        typeof user === "object" &&
        typeof user.id === "string" &&
        user.id &&
        typeof user.name === "string" &&
        typeof user.email === "string" &&
        typeof user.salt === "string" &&
        typeof user.hash === "string"
    );
  }

  function loadAccounts() {
    return normalizeAccounts(loadJSON(ACCOUNTS_KEY, { users: [] }));
  }

  /* ---------- 토스트 ---------- */

  function showToast(message, durationMs = 3500) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    els.toastRegion.appendChild(toast);
    while (els.toastRegion.childElementCount > 4) {
      els.toastRegion.firstElementChild.remove();
    }
    window.setTimeout(() => {
      toast.classList.add("is-leaving");
      window.setTimeout(() => toast.remove(), 250);
    }, durationMs);
  }

  /* ---------- 계정 (로컬 우선, Supabase 연결 전 임시) ---------- */

  function cryptoUnavailableError() {
    return new Error(
      "이 환경에서는 비밀번호 암호화를 사용할 수 없어 로그인 기능을 쓸 수 없습니다. HTTPS 주소나 localhost에서 열어 주세요."
    );
  }

  function bytesToHex(bytes) {
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  function generateSalt() {
    if (typeof crypto === "undefined" || typeof crypto.getRandomValues !== "function") {
      throw cryptoUnavailableError();
    }
    return bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  }

  async function hashPassword(password, salt) {
    if (
      typeof crypto === "undefined" ||
      !crypto.subtle ||
      typeof crypto.subtle.digest !== "function" ||
      typeof TextEncoder === "undefined"
    ) {
      throw cryptoUnavailableError();
    }
    const encoded = new TextEncoder().encode(`${salt}:${password}`);
    const digest = await crypto.subtle.digest("SHA-256", encoded);
    return bytesToHex(new Uint8Array(digest));
  }

  function showAuthError(message) {
    els.authError.textContent = message;
    els.authError.hidden = !message;
  }

  function setAuthMode(mode) {
    const isLogin = mode === "login";
    els.loginForm.hidden = !isLogin;
    els.registerForm.hidden = isLogin;
    els.authTabLogin.classList.toggle("is-active", isLogin);
    els.authTabRegister.classList.toggle("is-active", !isLogin);
    els.authTabLogin.setAttribute("aria-selected", String(isLogin));
    els.authTabRegister.setAttribute("aria-selected", String(!isLogin));
    showAuthError("");
  }

  function showAuthScreen(mode) {
    stopAlarmEngine();
    state.currentUser = null;
    state.data = emptyData();
    state.persistedTodosByDate = {};
    state.dirtyTodoDates.clear();
    state.editingEvent = null;
    els.appShell.hidden = true;
    els.authScreen.hidden = false;
    setAuthMode(mode || (loadAccounts().length > 0 ? "login" : "register"));
  }

  // v1 데이터(계정 없음)를 처음 가입한 사용자에게 한 번만 옮긴다.
  function migrateLegacyData(userId) {
    let alreadyMigrated = false;
    try {
      alreadyMigrated = localStorage.getItem(LEGACY_MIGRATED_KEY) === "1";
    } catch {
      alreadyMigrated = false;
    }
    if (alreadyMigrated) return 0;

    const legacyEvents = loadJSON(LEGACY_EVENTS_KEY, {});
    const legacyDiariesRaw = loadJSON(LEGACY_DIARIES_KEY, {});
    // v1 일기는 날짜당 1개(객체)였으므로 배열로 감싼다.
    const legacyDiaries = {};
    if (legacyDiariesRaw && typeof legacyDiariesRaw === "object" && !Array.isArray(legacyDiariesRaw)) {
      for (const [dateKey, diary] of Object.entries(legacyDiariesRaw)) {
        legacyDiaries[dateKey] = Array.isArray(diary) ? diary : [diary];
      }
    }

    const migrated = normalizeData({
      eventsByDate: legacyEvents,
      diariesByDate: legacyDiaries,
      todosByDate: {},
    });
    const count =
      Object.values(migrated.eventsByDate).reduce((sum, list) => sum + list.length, 0) +
      Object.values(migrated.diariesByDate).reduce((sum, list) => sum + list.length, 0);

    const saved = saveJSON(dataKeyFor(userId), { version: 2, ...migrated });
    if (!saved) return 0;
    try {
      localStorage.setItem(LEGACY_MIGRATED_KEY, "1");
    } catch {
      // 플래그 저장 실패 시 다음 가입자에게 중복 복사될 수 있으나, 데이터 자체는 안전하다.
    }
    return count;
  }

  async function handleRegister(event) {
    event.preventDefault();
    showAuthError("");
    const name = els.registerName.value.trim();
    const email = els.registerEmail.value.trim().toLowerCase();
    const password = els.registerPassword.value;
    const confirm = els.registerPasswordConfirm.value;

    if (!name) return showAuthError("이름을 입력해 주세요.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return showAuthError("올바른 이메일 주소를 입력해 주세요.");
    }
    if (password.length < 6) return showAuthError("비밀번호는 6자 이상이어야 합니다.");
    if (password !== confirm) return showAuthError("비밀번호 확인이 일치하지 않습니다.");

    const users = loadAccounts();
    if (users.some((user) => user.email.toLowerCase() === email)) {
      return showAuthError("이미 가입된 이메일입니다. 로그인해 주세요.");
    }

    let user;
    try {
      const salt = generateSalt();
      const hash = await hashPassword(password, salt);
      user = { id: generateId(), name, email, salt, hash, createdAt: Date.now() };
    } catch (error) {
      return showAuthError(error.message);
    }

    if (!saveJSON(ACCOUNTS_KEY, { users: [...users, user] })) {
      return showAuthError("계정을 저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.");
    }

    const migratedCount = migrateLegacyData(user.id);
    els.registerForm.reset();
    enterApp(user);
    showToast(`${name}님, 환영합니다!`);
    if (migratedCount > 0) {
      showToast(`기존 달력 데이터 ${migratedCount}개를 이 계정으로 옮겼어요.`, 5000);
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    showAuthError("");
    const email = els.loginEmail.value.trim().toLowerCase();
    const password = els.loginPassword.value;
    const user = loadAccounts().find((candidate) => candidate.email.toLowerCase() === email);
    if (!user) return showAuthError("이메일 또는 비밀번호가 올바르지 않습니다.");

    let hash;
    try {
      hash = await hashPassword(password, user.salt);
    } catch (error) {
      return showAuthError(error.message);
    }
    if (hash !== user.hash) {
      return showAuthError("이메일 또는 비밀번호가 올바르지 않습니다.");
    }

    els.loginForm.reset();
    enterApp(user);
    showToast(`${user.name}님, 다시 오셨네요!`);
  }

  function enterApp(user) {
    state.currentUser = { id: user.id, name: user.name, email: user.email };
    saveJSON(SESSION_KEY, { userId: user.id });
    state.data = normalizeData(loadJSON(dataKeyFor(user.id), null));
    state.persistedTodosByDate = cloneTodosByDate(state.data.todosByDate);
    state.dirtyTodoDates.clear();
    resetViewToToday();
    els.currentUserName.textContent = user.name;
    els.currentUserEmail.textContent = user.email;
    els.authScreen.hidden = true;
    els.appShell.hidden = false;
    renderAll();
    startAlarmEngine();
  }

  function handleLogout() {
    if (
      state.dirtyTodoDates.size > 0 &&
      !window.confirm("저장되지 않은 To-Do 변경이 있어요. 저장하지 않고 로그아웃할까요?")
    ) {
      return;
    }
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // 세션 삭제 실패 시에도 화면은 로그아웃 상태로 전환한다.
    }
    closeDiaryModal();
    closeEventModal();
    showAuthScreen("login");
    showToast("로그아웃했어요.");
  }

  function restoreSession() {
    const session = loadJSON(SESSION_KEY, null);
    if (session && typeof session.userId === "string") {
      const user = loadAccounts().find((candidate) => candidate.id === session.userId);
      if (user) {
        enterApp(user);
        return;
      }
    }
    showAuthScreen();
  }

  /* ---------- 데이터 조회 ---------- */

  function getDayEvents(dateKey) {
    const list = state.data.eventsByDate[dateKey];
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => {
      if (a.time && b.time) return a.time.localeCompare(b.time);
      if (a.time) return -1;
      if (b.time) return 1;
      return a.createdAt - b.createdAt;
    });
  }

  function getDayDiaries(dateKey) {
    const list = state.data.diariesByDate[dateKey];
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => a.createdAt - b.createdAt);
  }

  function getDayTodos(dateKey) {
    const list = state.data.todosByDate[dateKey];
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => a.createdAt - b.createdAt);
  }

  function getSlotIndexForTime(timeStr) {
    if (!timeStr) return -1;
    const hour = Number(timeStr.split(":")[0]);
    if (Number.isNaN(hour) || hour < 5) return -1;
    return TIME_SLOTS.findIndex((slot) => hour >= slot.startHour && hour < slot.endHour);
  }

  function countMonthEvents(year, monthIndex) {
    const prefix = `${year}-${String(monthIndex + 1).padStart(2, "0")}-`;
    let total = 0;
    for (const [key, list] of Object.entries(state.data.eventsByDate)) {
      if (key.startsWith(prefix) && Array.isArray(list)) total += list.length;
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
      cells.push({ year: prevDate.getFullYear(), month: prevDate.getMonth(), day: prevDate.getDate(), isOutside: true });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ year, month: monthIndex, day, isOutside: false });
    }
    const remaining = cellCount - cells.length;
    for (let day = 1; day <= remaining; day++) {
      const nextDate = new Date(year, monthIndex + 1, day);
      cells.push({ year: nextDate.getFullYear(), month: nextDate.getMonth(), day: nextDate.getDate(), isOutside: true });
    }
    return cells;
  }

  function createEventChip(item, includeTime = true) {
    const chip = document.createElement("div");
    chip.className = "event-chip";
    if (item.done) chip.classList.add("is-done");
    chip.dataset.color = sanitizeColor(item.color);

    const typeIcon = EVENT_TYPES[item.type] ? EVENT_TYPES[item.type].icon : "";
    const parts = [];
    if (typeIcon) parts.push(typeIcon);
    if (includeTime && item.time) parts.push(item.time);
    parts.push(item.text);
    if (item.reminder) parts.push("🔔");

    const textSpan = document.createElement("span");
    textSpan.className = "event-chip-text";
    textSpan.textContent = parts.join(" ");
    chip.appendChild(textSpan);
    return chip;
  }

  /* ---------- 렌더링 ---------- */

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

    els.periodUnitLabel.textContent = isMonth ? "월" : isWeek ? "주" : "일";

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

      const diaryCount = getDayDiaries(state.selectedDateKey).length;
      els.openDiaryBtn.classList.toggle("has-diary", diaryCount > 0);
      els.openDiaryBtn.disabled = diaryCount >= MAX_DIARIES_PER_DAY;
      els.openDiaryLabel.textContent = `새 일기 ${diaryCount}/${MAX_DIARIES_PER_DAY}`;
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

      // 날짜 표 밖 왼쪽 레일: 각 주(행) 맨 앞에 주별 이동 버튼
      if (dayOfWeek === 0) {
        const railCell = document.createElement("div");
        railCell.className = "week-rail-cell";
        const weekBtn = document.createElement("button");
        weekBtn.type = "button";
        weekBtn.className = "week-jump-btn";
        weekBtn.dataset.action = "open-week";
        weekBtn.dataset.weekStart = dateKey;
        weekBtn.textContent = "주간";
        weekBtn.title = "이 주의 주별 캘린더 보기";
        weekBtn.setAttribute("aria-label", `${cell.year}년 ${cell.month + 1}월 ${cell.day}일 주 주별 캘린더 보기`);
        railCell.appendChild(weekBtn);
        fragment.appendChild(railCell);
      }
      const isToday = dateKey === todayKey;
      const isSelected = dateKey === selectedDateKey;
      const events = getDayEvents(dateKey);
      const diaryCount = getDayDiaries(dateKey).length;

      const cellEl = document.createElement("div");
      cellEl.className = "day-cell";
      cellEl.dataset.date = dateKey;
      cellEl.setAttribute("role", "gridcell");
      cellEl.setAttribute("tabindex", "0");
      cellEl.setAttribute(
        "aria-label",
        `${cell.year}년 ${cell.month + 1}월 ${cell.day}일${isToday ? " (오늘)" : ""}${events.length > 0 ? `, 일정 ${events.length}개` : ""}${diaryCount > 0 ? `, 일기 ${diaryCount}개` : ""}, 일별 화면 보기`
      );
      cellEl.setAttribute("aria-selected", String(isSelected));
      cellEl.title = "눌러서 일별 화면 보기";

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

      if (diaryCount > 0) {
        const diaryDot = document.createElement("span");
        diaryDot.className = "diary-badge-dot";
        diaryDot.textContent = diaryCount > 1 ? `📔${diaryCount}` : "📔";
        diaryDot.title = `일기 ${diaryCount}개`;
        diaryDot.setAttribute("aria-hidden", "true");
        topRight.appendChild(diaryDot);
      }

      if (isToday) {
        const marker = document.createElement("span");
        marker.className = "today-marker";
        marker.textContent = "오늘";
        topRight.appendChild(marker);
      }

      if (topRight.childElementCount > 0) topRow.appendChild(topRight);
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
    if (sy !== ey) return `${sy}년 ${sm}월 ${sd}일 – ${ey}년 ${em}월 ${ed}일`;
    if (sm !== em) return `${sy}년 ${sm}월 ${sd}일 – ${em}월 ${ed}일`;
    return `${sy}년 ${sm}월 ${sd}일 – ${ed}일`;
  }

  function renderWeekView() {
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(state.weekStartKey, i));
    const todayKey = getTodayKey();

    els.viewLabel.textContent = formatWeekRangeLabel(weekDays);
    const weekTotal = countDateListEvents(weekDays);
    els.viewEventCount.textContent = weekTotal > 0 ? `일정 ${weekTotal}개` : "";

    const fragment = document.createDocumentFragment();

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

  function renderDiarySection(dateKey) {
    const diaries = getDayDiaries(dateKey);
    els.diaryCountLabel.textContent = `${diaries.length}/${MAX_DIARIES_PER_DAY}`;
    els.newDiaryBtn.disabled = diaries.length >= MAX_DIARIES_PER_DAY;
    els.newDiaryBtn.title =
      diaries.length >= MAX_DIARIES_PER_DAY ? "하루 최대 3개까지 쓸 수 있어요" : "이 날짜에 새 일기 쓰기";
    els.dayDiaryEmpty.hidden = diaries.length > 0;

    const fragment = document.createDocumentFragment();
    diaries.forEach((diary) => {
      const card = document.createElement("article");
      card.className = "day-diary-card";

      const body = document.createElement("div");
      body.className = "day-diary-preview-body";

      const meta = document.createElement("div");
      meta.className = "day-diary-meta";
      const icon = WEATHER_ICONS[diary.weather] || "📝";
      meta.textContent = diary.mood
        ? `${icon} ${diary.weather} · ${MOOD_ICONS[diary.mood] || ""} ${diary.mood}`
        : `${icon} ${diary.weather}`;

      const title = document.createElement("h3");
      title.className = "day-diary-title";
      title.textContent = diary.title || "(제목 없음)";

      const snippet = document.createElement("p");
      snippet.className = "day-diary-snippet";
      snippet.textContent = diary.content;

      body.append(meta, title, snippet);

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "day-diary-edit-btn";
      editBtn.dataset.action = "edit-diary";
      editBtn.dataset.id = diary.id;
      editBtn.textContent = "수정";
      editBtn.setAttribute("aria-label", `${diary.title || "일기"} 수정`);

      card.append(body, editBtn);
      fragment.appendChild(card);
    });
    els.dayDiaryList.replaceChildren(fragment);
  }

  function renderTodoSection(dateKey) {
    const todos = getDayTodos(dateKey);
    const doneCount = todos.filter((todo) => todo.done).length;
    els.todoCountLabel.textContent = `${doneCount}/${todos.length}`;
    els.todoEmpty.hidden = todos.length > 0;

    const dirtyHere = state.dirtyTodoDates.has(dateKey);
    const dirtyElsewhere = !dirtyHere && state.dirtyTodoDates.size > 0;
    els.todoSaveBtn.disabled = state.dirtyTodoDates.size === 0;
    els.todoSaveBtn.classList.toggle("is-dirty", state.dirtyTodoDates.size > 0);
    els.todoSaveStatus.textContent = dirtyHere
      ? "저장되지 않은 변경"
      : dirtyElsewhere
        ? "다른 날짜에 저장되지 않은 변경"
        : "저장됨";
    els.todoSaveStatus.classList.toggle("is-dirty", state.dirtyTodoDates.size > 0);

    const fragment = document.createDocumentFragment();
    todos.forEach((todo) => {
      const li = document.createElement("li");
      li.className = "todo-item";
      if (todo.done) li.classList.add("is-done");

      const checkBtn = document.createElement("button");
      checkBtn.type = "button";
      checkBtn.className = "event-check-btn todo-check-btn";
      checkBtn.dataset.action = "toggle-todo";
      checkBtn.dataset.id = todo.id;
      checkBtn.dataset.color = "indigo";
      checkBtn.setAttribute("aria-label", todo.done ? "완료 취소" : "완료 표시");
      checkBtn.setAttribute("aria-pressed", String(todo.done));
      if (todo.done) {
        checkBtn.innerHTML =
          '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
      }

      const textSpan = document.createElement("span");
      textSpan.className = "todo-text";
      textSpan.textContent = todo.text;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "delete-btn";
      delBtn.dataset.action = "delete-todo";
      delBtn.dataset.id = todo.id;
      delBtn.setAttribute("aria-label", `${todo.text} 삭제`);
      delBtn.title = "삭제";
      delBtn.innerHTML =
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

      li.append(checkBtn, textSpan, delBtn);
      fragment.appendChild(li);
    });
    els.todoList.replaceChildren(fragment);
  }

  function renderDayView() {
    const dateKey = state.selectedDateKey;
    const d = parseDateKey(dateKey);
    const events = getDayEvents(dateKey);

    els.viewLabel.textContent = `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS_SHORT_KO[d.getDay()]})`;
    els.viewEventCount.textContent = events.length > 0 ? `일정 ${events.length}개` : "";

    renderDiarySection(dateKey);
    renderTodoSection(dateKey);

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
    els.selectedDateTitle.textContent = formatDateKeyKo(selectedDateKey);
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
      body.dataset.action = "edit-event";
      body.dataset.id = item.id;
      body.setAttribute("role", "button");
      body.setAttribute("tabindex", "0");
      body.setAttribute("aria-label", `${item.text} 수정`);
      body.title = "눌러서 수정";

      const textP = document.createElement("p");
      textP.className = "event-text";
      const typeIcon = EVENT_TYPES[item.type] ? EVENT_TYPES[item.type].icon : "";
      textP.textContent = typeIcon ? `${typeIcon} ${item.text}` : item.text;
      body.appendChild(textP);

      const metaRow = document.createElement("div");
      metaRow.className = "event-meta-row";

      const typeBadge = document.createElement("span");
      typeBadge.className = "event-badge event-type-badge";
      typeBadge.dataset.type = item.type;
      typeBadge.textContent = EVENT_TYPES[item.type] ? EVENT_TYPES[item.type].label : "일정";
      metaRow.appendChild(typeBadge);

      if (item.time) {
        const timeBadge = document.createElement("span");
        timeBadge.className = "event-badge";
        timeBadge.textContent = item.time;
        metaRow.appendChild(timeBadge);
      }

      if (item.reminder) {
        const reminderBadge = document.createElement("span");
        reminderBadge.className = "event-badge event-reminder-badge";
        reminderBadge.textContent = `🔔 ${REMINDERS[item.reminder].label}`;
        metaRow.appendChild(reminderBadge);
      }

      body.appendChild(metaRow);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "delete-btn";
      delBtn.dataset.action = "delete";
      delBtn.dataset.id = item.id;
      delBtn.setAttribute("aria-label", `${item.text} 삭제`);
      delBtn.title = "삭제";
      delBtn.innerHTML =
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "event-edit-btn";
      editBtn.dataset.action = "edit-event";
      editBtn.dataset.id = item.id;
      editBtn.textContent = "수정";
      editBtn.setAttribute("aria-label", `${item.text} 수정`);

      li.append(checkBtn, body, editBtn, delBtn);
      fragment.appendChild(li);
    });

    els.eventList.replaceChildren(fragment);
  }

  function renderAll() {
    if (!state.currentUser) return;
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

  /* ---------- 화면 이동 ---------- */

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
    syncDateContext(getTodayKey());
    renderAll();
  }

  function openWeekView(weekStartKey) {
    state.viewMode = "week";
    state.weekStartKey = weekStartKey;
    const weekStart = parseDateKey(weekStartKey);
    const weekEnd = parseDateKey(addDays(weekStartKey, 6));
    const currentSelected = parseDateKey(state.selectedDateKey);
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

  /* ---------- 일정 ---------- */

  function addEvent(text, time, color, type, reminder) {
    const trimmed = text.trim();
    if (!trimmed) return false;

    const key = state.selectedDateKey;
    const current = Array.isArray(state.data.eventsByDate[key]) ? state.data.eventsByDate[key] : [];
    state.data.eventsByDate[key] = [
      ...current,
      {
        id: generateId(),
        text: trimmed.slice(0, 120),
        time: time || "",
        color: sanitizeColor(color),
        done: false,
        createdAt: Date.now(),
        type: Object.prototype.hasOwnProperty.call(EVENT_TYPES, type) ? type : "schedule",
        reminder:
          typeof reminder === "string" && Object.prototype.hasOwnProperty.call(REMINDERS, reminder)
            ? reminder
            : "",
        notifiedKey: "",
      },
    ];
    saveData();
    renderAll();
    return true;
  }

  function toggleEvent(id) {
    const key = state.selectedDateKey;
    const current = state.data.eventsByDate[key];
    if (!Array.isArray(current)) return;
    state.data.eventsByDate[key] = current.map((item) =>
      item.id === id ? { ...item, done: !item.done } : item
    );
    saveData();
    renderAll();
  }

  function deleteEvent(id) {
    const key = state.selectedDateKey;
    const current = state.data.eventsByDate[key];
    if (!Array.isArray(current)) return;
    const filtered = current.filter((item) => item.id !== id);
    if (filtered.length > 0) {
      state.data.eventsByDate[key] = filtered;
    } else {
      delete state.data.eventsByDate[key];
    }
    saveData();
    renderAll();
  }

  /* ---------- 알람 ---------- */

  function requestNotificationPermission() {
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "default") {
      Notification.requestPermission().catch(() => {
        // 권한을 거부해도 인앱 토스트로 알린다.
      });
    }
  }

  function eventBaseTimeMs(dateKey, item) {
    const d = parseDateKey(dateKey);
    const [hour, minute] = (item.time || "09:00").split(":").map(Number);
    d.setHours(hour, minute, 0, 0);
    return d.getTime();
  }

  function fireAlarm(dateKey, item) {
    const typeLabel = EVENT_TYPES[item.type] ? EVENT_TYPES[item.type].label : "일정";
    const when = `${formatDateKeyKo(dateKey)}${item.time ? ` ${item.time}` : ""}`;
    const title = `⏰ ${typeLabel} 알람`;
    const body = `${item.text} · ${when} (${REMINDERS[item.reminder].label})`;

    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        new Notification(title, { body });
        return;
      } catch {
        // 알림 생성 실패 시 토스트로 대체한다.
      }
    }
    showToast(`${title} — ${body}`, 10000);
  }

  function checkAlarms() {
    if (!state.currentUser) return;
    const now = Date.now();
    let changed = false;

    for (const [dateKey, list] of Object.entries(state.data.eventsByDate)) {
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (!item.reminder || item.done) continue;
        const reminder = REMINDERS[item.reminder];
        if (!reminder || reminder.offsetMs === null) continue;

        const baseMs = eventBaseTimeMs(dateKey, item);
        const fireAtMs = baseMs - reminder.offsetMs;
        const notifiedKey = `${dateKey}|${item.time || "09:00"}|${item.reminder}`;
        if (item.notifiedKey === notifiedKey) continue;
        if (now < fireAtMs) continue;

        item.notifiedKey = notifiedKey;
        changed = true;
        // 너무 오래 지난 알람은 울리지 않고 조용히 처리한다.
        if (now <= baseMs + ALARM_GRACE_MS) {
          fireAlarm(dateKey, item);
        }
      }
    }

    if (changed) saveData();
  }

  function startAlarmEngine() {
    stopAlarmEngine();
    checkAlarms();
    state.alarmTimerId = window.setInterval(checkAlarms, ALARM_CHECK_INTERVAL_MS);
  }

  function stopAlarmEngine() {
    if (state.alarmTimerId !== null) {
      window.clearInterval(state.alarmTimerId);
      state.alarmTimerId = null;
    }
  }

  /* ---------- To-Do (명시적 저장) ---------- */
  // 추가·체크·삭제는 초안(state.data)에만 반영하고 dirty로 표시한다.
  // 저장 버튼을 눌러야 localStorage에 기록된다. 날짜/화면을 오가도 초안은 유지된다.

  function refreshTodoDirty(dateKey) {
    const draft = JSON.stringify(state.data.todosByDate[dateKey] || []);
    const saved = JSON.stringify(state.persistedTodosByDate[dateKey] || []);
    if (draft === saved) {
      state.dirtyTodoDates.delete(dateKey);
    } else {
      state.dirtyTodoDates.add(dateKey);
    }
  }

  function addTodo(text) {
    const trimmed = text.trim();
    if (!trimmed) return false;
    const key = state.selectedDateKey;
    const current = Array.isArray(state.data.todosByDate[key]) ? state.data.todosByDate[key] : [];
    state.data.todosByDate[key] = [
      ...current,
      { id: generateId(), text: trimmed.slice(0, 120), done: false, createdAt: Date.now() },
    ];
    refreshTodoDirty(key);
    renderDayView();
    return true;
  }

  function toggleTodo(id) {
    const key = state.selectedDateKey;
    const current = state.data.todosByDate[key];
    if (!Array.isArray(current)) return;
    state.data.todosByDate[key] = current.map((todo) =>
      todo.id === id ? { ...todo, done: !todo.done } : todo
    );
    refreshTodoDirty(key);
    renderDayView();
  }

  function deleteTodo(id) {
    const key = state.selectedDateKey;
    const current = state.data.todosByDate[key];
    if (!Array.isArray(current)) return;
    const filtered = current.filter((todo) => todo.id !== id);
    if (filtered.length > 0) {
      state.data.todosByDate[key] = filtered;
    } else {
      delete state.data.todosByDate[key];
    }
    refreshTodoDirty(key);
    renderDayView();
  }

  function saveTodos() {
    if (!state.currentUser || state.dirtyTodoDates.size === 0) return;
    const previousPersisted = state.persistedTodosByDate;
    state.persistedTodosByDate = cloneTodosByDate(state.data.todosByDate);
    if (!saveData()) {
      // 저장 실패 시 dirty 상태를 유지해 다시 시도할 수 있게 한다.
      state.persistedTodosByDate = previousPersisted;
      return;
    }
    state.dirtyTodoDates.clear();
    renderDayView();
    showToast("할 일이 저장되었습니다.");
  }

  /* ---------- 일정 수정 모달 ---------- */

  function setEditColorSelection(color) {
    const target = sanitizeColor(color);
    state.editSelectedColor = target;
    els.editColorDots.forEach((dot) => {
      const active = dot.dataset.color === target;
      dot.classList.toggle("is-active", active);
      dot.setAttribute("aria-checked", String(active));
    });
  }

  function openEditEventModal(dateKey, eventId) {
    const item = getDayEvents(dateKey).find((candidate) => candidate.id === eventId);
    if (!item) return;
    state.editingEvent = { dateKey, id: eventId };
    state.modalReturnFocus = document.activeElement;
    els.editEventText.value = item.text;
    els.editEventDate.value = dateKey;
    els.editEventTime.value = item.time || "";
    els.editEventType.value = item.type;
    els.editEventReminder.value = item.reminder || "";
    els.editEventDone.checked = item.done === true;
    setEditColorSelection(item.color);
    els.eventModal.hidden = false;
    els.editEventText.focus();
    els.editEventText.select();
  }

  function closeEventModal() {
    if (els.eventModal.hidden) return;
    els.eventModal.hidden = true;
    state.editingEvent = null;
    const target = state.modalReturnFocus;
    state.modalReturnFocus = null;
    if (target && typeof target.focus === "function" && document.contains(target)) {
      target.focus();
    }
  }

  function removeEventFromDate(dateKey, eventId) {
    const current = state.data.eventsByDate[dateKey];
    if (!Array.isArray(current)) return null;
    const existing = current.find((item) => item.id === eventId) || null;
    const remaining = current.filter((item) => item.id !== eventId);
    if (remaining.length > 0) {
      state.data.eventsByDate[dateKey] = remaining;
    } else {
      delete state.data.eventsByDate[dateKey];
    }
    return existing;
  }

  function saveEditedEvent(event) {
    event.preventDefault();
    if (!state.editingEvent) return;
    const text = els.editEventText.value.trim();
    const dateKey = els.editEventDate.value;
    if (!text) {
      showToast("내용을 입력해 주세요.");
      els.editEventText.focus();
      return;
    }
    if (!isValidDateKey(dateKey)) {
      showToast("날짜를 선택해 주세요.");
      els.editEventDate.focus();
      return;
    }

    const { dateKey: originalDateKey, id } = state.editingEvent;
    const originalList = state.data.eventsByDate[originalDateKey] || [];
    const existing = originalList.find((item) => item.id === id);
    if (!existing) {
      closeEventModal();
      renderAll();
      return;
    }

    const time = els.editEventTime.value || "";
    const type = Object.prototype.hasOwnProperty.call(EVENT_TYPES, els.editEventType.value)
      ? els.editEventType.value
      : "schedule";
    const reminder =
      typeof els.editEventReminder.value === "string" &&
      Object.prototype.hasOwnProperty.call(REMINDERS, els.editEventReminder.value)
        ? els.editEventReminder.value
        : "";
    // 날짜·시간·알람이 바뀌면 새 일정 기준으로 알람이 다시 울릴 수 있게 초기화한다.
    const scheduleChanged =
      dateKey !== originalDateKey || time !== (existing.time || "") || reminder !== (existing.reminder || "");

    const updated = {
      ...existing,
      text: text.slice(0, 120),
      time,
      color: sanitizeColor(state.editSelectedColor),
      done: els.editEventDone.checked,
      type,
      reminder,
      notifiedKey: scheduleChanged ? "" : existing.notifiedKey || "",
    };

    removeEventFromDate(originalDateKey, id);
    const targetList = Array.isArray(state.data.eventsByDate[dateKey])
      ? state.data.eventsByDate[dateKey]
      : [];
    state.data.eventsByDate[dateKey] = [...targetList, updated];

    saveData();
    syncDateContext(dateKey);
    closeEventModal();
    renderAll();
    showToast("일정을 저장했어요.");
    if (reminder) {
      requestNotificationPermission();
      checkAlarms();
    }
  }

  function deleteEditedEvent() {
    if (!state.editingEvent) return;
    if (!window.confirm("이 일정을 삭제할까요? 되돌릴 수 없습니다.")) return;
    removeEventFromDate(state.editingEvent.dateKey, state.editingEvent.id);
    saveData();
    closeEventModal();
    renderAll();
    showToast("일정을 삭제했어요.");
  }

  /* ---------- 일기 모달 ---------- */

  function setWeatherSelection(weather) {
    const target = WEATHER_ICONS[weather] ? weather : "맑음";
    state.selectedWeather = target;
    els.weatherBtns.forEach((btn) => {
      const active = btn.dataset.weather === target;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", String(active));
    });
  }

  function setMoodSelection(mood) {
    const target = MOOD_ICONS[mood] ? mood : "보통";
    state.selectedMood = target;
    els.moodBtns.forEach((btn) => {
      const active = btn.dataset.mood === target;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", String(active));
    });
  }

  function diaryCountExcludingEditing(dateKey) {
    const diaries = getDayDiaries(dateKey);
    if (state.editingDiary && state.editingDiary.dateKey === dateKey) {
      return diaries.filter((diary) => diary.id !== state.editingDiary.id).length;
    }
    return diaries.length;
  }

  function updateDiaryDateHint() {
    const dateKey = els.diaryDate.value;
    if (!isValidDateKey(dateKey)) {
      els.diaryDateHint.textContent = "날짜 칸을 누르면 달력에서 선택할 수 있어요.";
      return;
    }
    const count = diaryCountExcludingEditing(dateKey);
    const full = count >= MAX_DIARIES_PER_DAY;
    els.diaryDateHint.textContent = full
      ? `${formatDateKeyKo(dateKey)} 일기 ${count}/${MAX_DIARIES_PER_DAY} · 가득 찼어요. 다른 날짜를 선택해 주세요.`
      : `${formatDateKeyKo(dateKey)} 일기 ${count}/${MAX_DIARIES_PER_DAY} · 날짜 칸을 누르면 달력에서 선택할 수 있어요.`;
    els.diaryDateHint.classList.toggle("is-full", full);
  }

  function openDiaryModal() {
    state.modalReturnFocus = document.activeElement;
    els.diaryModal.hidden = false;
    updateDiaryDateHint();
    els.diaryTitle.focus();
  }

  function openNewDiaryModal(dateKey = state.selectedDateKey) {
    if (getDayDiaries(dateKey).length >= MAX_DIARIES_PER_DAY) {
      showToast(`이 날짜는 일기가 ${MAX_DIARIES_PER_DAY}개 가득 찼어요.`);
      return;
    }
    state.editingDiary = null;
    els.diaryModalTitle.textContent = "새 일기";
    els.diaryDate.value = dateKey;
    setWeatherSelection("맑음");
    setMoodSelection("보통");
    els.diaryTitle.value = "";
    els.diaryContent.value = "";
    els.deleteDiaryBtn.hidden = true;
    openDiaryModal();
  }

  function openEditDiaryModal(dateKey, diaryId) {
    const diary = getDayDiaries(dateKey).find((candidate) => candidate.id === diaryId);
    if (!diary) return;
    state.editingDiary = { dateKey, id: diaryId };
    els.diaryModalTitle.textContent = "일기 수정";
    els.diaryDate.value = dateKey;
    setWeatherSelection(diary.weather);
    setMoodSelection(diary.mood || "보통");
    els.diaryTitle.value = diary.title;
    els.diaryContent.value = diary.content;
    els.deleteDiaryBtn.hidden = false;
    openDiaryModal();
  }

  function closeDiaryModal() {
    if (els.diaryModal.hidden) return;
    els.diaryModal.hidden = true;
    state.editingDiary = null;
    const target = state.modalReturnFocus;
    state.modalReturnFocus = null;
    if (target && typeof target.focus === "function" && document.contains(target)) {
      target.focus();
    }
  }

  function saveDiary(event) {
    event.preventDefault();
    const dateKey = els.diaryDate.value;
    const title = els.diaryTitle.value.trim();
    const content = els.diaryContent.value.trim();
    if (!isValidDateKey(dateKey)) {
      showToast("날짜를 선택해 주세요.");
      els.diaryDate.focus();
      return;
    }
    if (!title || !content) return;

    if (diaryCountExcludingEditing(dateKey) >= MAX_DIARIES_PER_DAY) {
      showToast(
        `${formatDateKeyKo(dateKey)}에는 일기가 이미 ${MAX_DIARIES_PER_DAY}개예요. 다른 날짜를 선택해 주세요.`,
        5000
      );
      updateDiaryDateHint();
      return;
    }

    const now = Date.now();
    let entry;
    if (state.editingDiary) {
      const originalList = state.data.diariesByDate[state.editingDiary.dateKey] || [];
      const existing = originalList.find((diary) => diary.id === state.editingDiary.id);
      entry = {
        id: state.editingDiary.id,
        date: dateKey,
        weather: state.selectedWeather,
        mood: state.selectedMood,
        title: title.slice(0, 100),
        content,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      const remaining = originalList.filter((diary) => diary.id !== state.editingDiary.id);
      if (remaining.length > 0) {
        state.data.diariesByDate[state.editingDiary.dateKey] = remaining;
      } else {
        delete state.data.diariesByDate[state.editingDiary.dateKey];
      }
    } else {
      entry = {
        id: generateId(),
        date: dateKey,
        weather: state.selectedWeather,
        mood: state.selectedMood,
        title: title.slice(0, 100),
        content,
        createdAt: now,
        updatedAt: now,
      };
    }

    const targetList = Array.isArray(state.data.diariesByDate[dateKey])
      ? state.data.diariesByDate[dateKey]
      : [];
    state.data.diariesByDate[dateKey] = [...targetList, entry];

    saveData();
    syncDateContext(dateKey);
    closeDiaryModal();
    renderAll();
    showToast("일기를 저장했어요.");
  }

  function deleteDiary() {
    if (!state.editingDiary) return;
    if (!window.confirm("이 일기를 삭제할까요? 되돌릴 수 없습니다.")) return;
    const { dateKey, id } = state.editingDiary;
    const current = state.data.diariesByDate[dateKey];
    if (Array.isArray(current)) {
      const filtered = current.filter((diary) => diary.id !== id);
      if (filtered.length > 0) {
        state.data.diariesByDate[dateKey] = filtered;
      } else {
        delete state.data.diariesByDate[dateKey];
      }
      saveData();
    }
    closeDiaryModal();
    renderAll();
    showToast("일기를 삭제했어요.");
  }


  /* ---------- 일기 PDF 저장 ---------- */

  function collectDiariesInRange(startKey, endKey) {
    const days = [];
    let total = 0;
    Object.keys(state.data.diariesByDate)
      .filter((dateKey) => dateKey >= startKey && dateKey <= endKey)
      .sort()
      .forEach((dateKey) => {
        const diaries = getDayDiaries(dateKey);
        if (diaries.length === 0) return;
        days.push({ dateKey, diaries });
        total += diaries.length;
      });
    return { days, total };
  }

  function updatePdfRangeSummary() {
    const startKey = els.pdfStartDate.value;
    const endKey = els.pdfEndDate.value;
    let message = "";
    let valid = false;
    if (!isValidDateKey(startKey) || !isValidDateKey(endKey)) {
      message = "시작 날짜와 끝 날짜를 선택해 주세요.";
    } else if (startKey > endKey) {
      message = "시작 날짜가 끝 날짜보다 늦어요. 기간을 다시 선택해 주세요.";
    } else {
      const { days, total } = collectDiariesInRange(startKey, endKey);
      if (total === 0) {
        message = `${formatDateKeyKo(startKey)} ~ ${formatDateKeyKo(endKey)} 기간에 저장할 일기가 없어요.`;
      } else {
        valid = true;
        message = `${formatDateKeyKo(startKey)} ~ ${formatDateKeyKo(endKey)} · 일기 ${total}개 (${days.length}일치, 하루가 한 페이지에서 시작합니다)`;
      }
    }
    els.pdfRangeSummary.textContent = message;
    els.pdfRangeSummary.classList.toggle("is-invalid", !valid);
    els.pdfExportBtn.disabled = !valid;
    return valid;
  }

  function openPdfModal() {
    state.modalReturnFocus = document.activeElement;
    els.pdfStartDate.value = state.selectedDateKey;
    els.pdfEndDate.value = state.selectedDateKey;
    els.pdfModal.hidden = false;
    updatePdfRangeSummary();
    els.pdfStartDate.focus();
  }

  function closePdfModal() {
    if (els.pdfModal.hidden) return;
    els.pdfModal.hidden = true;
    const target = state.modalReturnFocus;
    state.modalReturnFocus = null;
    if (target && typeof target.focus === "function" && document.contains(target)) {
      target.focus();
    }
  }

  function buildDiaryPrintFrame(days) {
    const iframe = document.createElement("iframe");
    iframe.className = "diary-print-frame";
    iframe.title = "일기 PDF 인쇄";
    iframe.setAttribute("aria-hidden", "true");
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument;
    if (!doc || !doc.head || !doc.body) {
      iframe.remove();
      return null;
    }
    doc.title = "일기";

    const style = doc.createElement("style");
    style.textContent = [
      "@page { size: A4; margin: 18mm 16mm; }",
      "* { box-sizing: border-box; }",
      "body { margin: 0; font-family: 'Pretendard Variable', Pretendard, -apple-system, 'Segoe UI', 'Noto Sans KR', sans-serif; color: #111827; line-height: 1.7; }",
      ".diary-print-day { break-before: page; page-break-before: always; }",
      ".diary-print-day:first-child { break-before: auto; page-break-before: auto; }",
      ".diary-print-date { margin: 0 0 4px; font-size: 20px; font-weight: 700; }",
      ".diary-print-entry { margin-top: 22px; }",
      ".diary-print-entry:first-of-type { margin-top: 14px; }",
      ".diary-print-title { margin: 0 0 4px; font-size: 16px; font-weight: 700; break-after: avoid; }",
      ".diary-print-meta { margin: 0 0 10px; font-size: 12.5px; color: #4b5563; }",
      ".diary-print-content { margin: 0; font-size: 14px; white-space: pre-wrap; word-break: break-word; }",
    ].join("\n");
    doc.head.appendChild(style);

    days.forEach(({ dateKey, diaries }) => {
      const section = doc.createElement("section");
      section.className = "diary-print-day";

      const heading = doc.createElement("h1");
      heading.className = "diary-print-date";
      const d = parseDateKey(dateKey);
      heading.textContent = `${formatDateKeyKo(dateKey)} (${WEEKDAYS_KO[d.getDay()]})`;
      section.appendChild(heading);

      diaries.forEach((diary) => {
        const article = doc.createElement("article");
        article.className = "diary-print-entry";

        const title = doc.createElement("h2");
        title.className = "diary-print-title";
        title.textContent = diary.title || "(제목 없음)";

        const meta = doc.createElement("p");
        meta.className = "diary-print-meta";
        const weatherIcon = WEATHER_ICONS[diary.weather] || "📝";
        meta.textContent = diary.mood
          ? `${weatherIcon} ${diary.weather} · ${MOOD_ICONS[diary.mood] || ""} 기분 ${diary.mood}`
          : `${weatherIcon} ${diary.weather}`;

        const content = doc.createElement("p");
        content.className = "diary-print-content";
        content.textContent = diary.content;

        article.append(title, meta, content);
        section.appendChild(article);
      });

      doc.body.appendChild(section);
    });

    return iframe;
  }

  function exportDiaryPdf(event) {
    event.preventDefault();
    const startKey = els.pdfStartDate.value;
    const endKey = els.pdfEndDate.value;
    if (!isValidDateKey(startKey) || !isValidDateKey(endKey) || startKey > endKey) {
      updatePdfRangeSummary();
      showToast("기간을 다시 선택해 주세요.");
      return;
    }
    const { days, total } = collectDiariesInRange(startKey, endKey);
    if (total === 0) {
      updatePdfRangeSummary();
      showToast("선택한 기간에 저장할 일기가 없어요.");
      return;
    }

    const iframe = buildDiaryPrintFrame(days);
    if (!iframe || !iframe.contentWindow || typeof iframe.contentWindow.print !== "function") {
      if (iframe) iframe.remove();
      showToast("인쇄 창을 열 수 없어요. 브라우저 설정을 확인해 주세요.", 5000);
      return;
    }

    closePdfModal();
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch {
      iframe.remove();
      showToast("인쇄 창을 열 수 없어요. 브라우저 설정을 확인해 주세요.", 5000);
      return;
    }
    // 인쇄 대화상자가 문서를 읽을 시간을 준 뒤 정리한다.
    window.setTimeout(() => iframe.remove(), 60000);
    if (iframe.contentWindow.addEventListener) {
      iframe.contentWindow.addEventListener("afterprint", () => {
        window.setTimeout(() => iframe.remove(), 500);
      });
    }
  }

  function trapModalTab(event, modalEl) {
    const focusable = Array.from(
      modalEl.querySelectorAll(
        'button:not([disabled]), input, textarea, select, [tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => !element.hidden && element.offsetParent !== null);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ---------- 이벤트 바인딩 ---------- */

  els.authTabLogin.addEventListener("click", () => setAuthMode("login"));
  els.authTabRegister.addEventListener("click", () => setAuthMode("register"));
  els.loginForm.addEventListener("submit", handleLogin);
  els.registerForm.addEventListener("submit", handleRegister);
  els.logoutBtn.addEventListener("click", handleLogout);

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

  els.openDiaryBtn.addEventListener("click", () => openNewDiaryModal(state.selectedDateKey));
  els.newDiaryBtn.addEventListener("click", () => openNewDiaryModal(state.selectedDateKey));

  els.dayDiaryList.addEventListener("click", (event) => {
    const editBtn = event.target.closest('[data-action="edit-diary"]');
    if (!editBtn || !editBtn.dataset.id) return;
    openEditDiaryModal(state.selectedDateKey, editBtn.dataset.id);
  });

  els.calendarGrid.addEventListener("click", (event) => {
    const weekBtn = event.target.closest('[data-action="open-week"]');
    if (weekBtn && weekBtn.dataset.weekStart) {
      event.stopPropagation();
      openWeekView(weekBtn.dataset.weekStart);
      return;
    }
    const cell = event.target.closest(".day-cell");
    if (!cell || !cell.dataset.date) return;
    openDayView(cell.dataset.date);
  });

  els.calendarGrid.addEventListener("keydown", (event) => {
    if (event.target.closest('[data-action="open-week"]')) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    const cell = event.target.closest(".day-cell");
    if (!cell || !cell.dataset.date) return;
    event.preventDefault();
    openDayView(cell.dataset.date);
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
    const reminder = els.eventReminder.value;
    const added = addEvent(
      els.eventInput.value,
      els.eventTime.value,
      state.selectedColor,
      els.eventType.value,
      reminder
    );
    if (!added) return;
    els.eventInput.value = "";
    els.eventTime.value = "";
    els.eventType.value = "schedule";
    els.eventReminder.value = "";
    els.eventInput.focus();
    if (reminder) {
      requestNotificationPermission();
      showToast("알람이 설정됐어요. 이 페이지가 열려 있을 때 울립니다.");
      checkAlarms();
    }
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
    } else if (action === "edit-event") {
      openEditEventModal(state.selectedDateKey, id);
    }
  });

  els.eventList.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const body = event.target.closest('[data-action="edit-event"]');
    if (!body || !body.dataset.id || body.tagName === "BUTTON") return;
    event.preventDefault();
    openEditEventModal(state.selectedDateKey, body.dataset.id);
  });

  els.todoForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (addTodo(els.todoInput.value)) {
      els.todoInput.value = "";
      els.todoInput.focus();
    }
  });

  els.todoList.addEventListener("click", (event) => {
    const actionBtn = event.target.closest("[data-action]");
    if (!actionBtn || !actionBtn.dataset.id) return;
    if (actionBtn.dataset.action === "toggle-todo") {
      toggleTodo(actionBtn.dataset.id);
    } else if (actionBtn.dataset.action === "delete-todo") {
      deleteTodo(actionBtn.dataset.id);
    }
  });

  els.todoSaveBtn.addEventListener("click", saveTodos);

  window.addEventListener("beforeunload", (event) => {
    if (state.dirtyTodoDates.size === 0) return;
    event.preventDefault();
    event.returnValue = "";
  });


  els.weatherBtns.forEach((btn) => {
    btn.addEventListener("click", () => setWeatherSelection(btn.dataset.weather));
  });

  els.moodBtns.forEach((btn) => {
    btn.addEventListener("click", () => setMoodSelection(btn.dataset.mood));
  });

  els.diaryPdfBtn.addEventListener("click", openPdfModal);
  els.pdfStartDate.addEventListener("change", updatePdfRangeSummary);
  els.pdfStartDate.addEventListener("input", updatePdfRangeSummary);
  els.pdfEndDate.addEventListener("change", updatePdfRangeSummary);
  els.pdfEndDate.addEventListener("input", updatePdfRangeSummary);
  els.pdfForm.addEventListener("submit", exportDiaryPdf);
  els.closePdfBtn.addEventListener("click", closePdfModal);
  els.cancelPdfBtn.addEventListener("click", closePdfModal);

  els.pdfModal.addEventListener("click", (event) => {
    if (event.target === els.pdfModal) closePdfModal();
  });

  // 날짜를 바꿔도 작성 중인 제목·내용·날씨는 그대로 둔다. 개수 안내만 갱신한다.
  els.diaryDate.addEventListener("change", updateDiaryDateHint);
  els.diaryDate.addEventListener("input", updateDiaryDateHint);

  els.diaryForm.addEventListener("submit", saveDiary);
  els.deleteDiaryBtn.addEventListener("click", deleteDiary);
  els.closeDiaryBtn.addEventListener("click", closeDiaryModal);
  els.cancelDiaryBtn.addEventListener("click", closeDiaryModal);

  els.diaryModal.addEventListener("click", (event) => {
    if (event.target === els.diaryModal) closeDiaryModal();
  });

  els.editColorDots.forEach((dot) => {
    dot.addEventListener("click", () => setEditColorSelection(dot.dataset.color));
  });
  els.eventEditForm.addEventListener("submit", saveEditedEvent);
  els.deleteEventBtn.addEventListener("click", deleteEditedEvent);
  els.closeEventBtn.addEventListener("click", closeEventModal);
  els.cancelEventBtn.addEventListener("click", closeEventModal);

  els.eventModal.addEventListener("click", (event) => {
    if (event.target === els.eventModal) closeEventModal();
  });

  document.addEventListener("keydown", (event) => {
    const openModal = !els.pdfModal.hidden
      ? { el: els.pdfModal, close: closePdfModal }
      : !els.eventModal.hidden
        ? { el: els.eventModal, close: closeEventModal }
        : !els.diaryModal.hidden
          ? { el: els.diaryModal, close: closeDiaryModal }
          : null;
    if (!openModal) return;
    if (event.key === "Escape") {
      openModal.close();
    } else if (event.key === "Tab") {
      trapModalTab(event, openModal.el);
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkAlarms();
  });

  /* ---------- 시작 ---------- */

  resetViewToToday();
  restoreSession();
})();
