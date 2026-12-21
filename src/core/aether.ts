// ============================================================
// AETHER CORE — единое ядро системы
// ------------------------------------------------------------
// · единое состояние системы      → CoreSnapshot (immutable-снимок)
// · центральная шина событий      → on()/emit()
// · единый API для интерфейса     → aether.* (injectFault, setSpeed…)
// · мониторинг модулей            → реестр mods + телеметрия
// · управление задачами           → очередь tasks
// · журнал событий                → log (уровни info/ok/warn/error/sys)
// · обработка ошибок              → try/catch вокруг цикла симуляции
// · восстановление после сбоев    → протокол recovering/restarting
// Все подсистемы (HUD, 3D-среда) работают только через это ядро.
// ============================================================

export type ModuleStatus =
  | 'active'
  | 'busy'
  | 'warning'
  | 'error'
  | 'recovering'
  | 'restarting';

export type LogLevel = 'info' | 'ok' | 'warn' | 'error' | 'sys';

export interface LogEntry {
  id: number;
  ts: number;
  level: LogLevel;
  source: string;
  text: string;
}

export interface TaskItem {
  id: number;
  title: string;
  moduleId: string;
  moduleCode: string;
  progress: number; // 0..1
  status: 'running' | 'done' | 'failed';
}

export interface ModuleState {
  id: string;
  code: string;
  name: string;
  role: string;
  status: ModuleStatus;
  load: number; // 0..1
  integrity: number; // 0..100
  throughput: number; // ops/s
  pos: [number, number, number];
}

export interface CoreCounts {
  active: number;
  busy: number;
  running: number;
  done: number;
  faults: number;
}

export interface CoreSnapshot {
  tick: number;
  uptime: number; // сек
  speed: number;
  paused: boolean;
  coreHealth: number; // 0..100
  flow: number; // суммарный поток ops/s
  modules: ModuleState[];
  log: LogEntry[];
  tasks: TaskItem[];
  flowHistory: number[];
  counts: CoreCounts;
}

// ── палитра состояний (3D-среда и HUD используют один источник) ──
export const STATUS_HEX: Record<ModuleStatus, number> = {
  active: 0x00ffa3,
  busy: 0xd8ffe9,
  warning: 0xffc24b,
  error: 0xff5d6c,
  recovering: 0x59d4ff,
  restarting: 0x7c948a,
};

export const STATUS_COLOR: Record<ModuleStatus, string> = {
  active: '#00ffa3',
  busy: '#d8ffe9',
  warning: '#ffc24b',
  error: '#ff5d6c',
  recovering: '#59d4ff',
  restarting: '#7c948a',
};

export const STATUS_LABEL: Record<ModuleStatus, string> = {
  active: 'АКТИВЕН',
  busy: 'ЗАНЯТ',
  warning: 'ПЕРЕГРЕВ',
  error: 'СБОЙ',
  recovering: 'ВОССТАНОВЛЕНИЕ',
  restarting: 'ПЕРЕЗАПУСК',
};

// ── реестр модулей (позиции — якоря в 3D-среде) ──
const MODULE_DEFS = [
  { id: 'ax01', code: 'AX-01', name: 'НЕЙРОСИНТЕЗ', role: 'Синтез нейроматриц и адаптивных моделей поведения ядра.', pos: [5.4, 3.2, 1.2] as [number, number, number], base: 0.62 },
  { id: 'df02', code: 'DF-02', name: 'ПОТОКИ ДАННЫХ', role: 'Маршрутизация и балансировка живых потоков между контурами.', pos: [2.6, 1.8, 5.8] as [number, number, number], base: 0.55 },
  { id: 'mm03', code: 'MM-03', name: 'ПАМЯТЬ · СИНХРОН', role: 'Синхронизация сегментов памяти, консистентность состояний.', pos: [-3.4, 2.6, 5.0] as [number, number, number], base: 0.48 },
  { id: 'sn04', code: 'SN-04', name: 'СЕНСОРНАЯ СЕТЬ', role: 'Приём и первичная фильтрация телеметрии внешней среды.', pos: [-6.2, 3.8, 0.4] as [number, number, number], base: 0.58 },
  { id: 'qc05', code: 'QC-05', name: 'КВАНТОВЫЙ КЭШ', role: 'Сверхбыстрый кэш прогнозных вычислений ядра.', pos: [-4.0, 2.0, -4.8] as [number, number, number], base: 0.5 },
  { id: 'gd06', code: 'GD-06', name: 'КОНТУР ЗАЩИТЫ', role: 'Экранирование ядра, верификация целостности, карантин аномалий.', pos: [1.2, 4.4, -6.0] as [number, number, number], base: 0.44 },
  { id: 'gn07', code: 'GN-07', name: 'ГЕНОМ СРЕДЫ', role: 'Сборка живой 3D-среды и интерфейсных структур.', pos: [5.6, 2.4, -3.6] as [number, number, number], base: 0.66 },
];

interface SimModule {
  id: string;
  code: string;
  name: string;
  role: string;
  pos: [number, number, number];
  base: number;
  status: ModuleStatus;
  load: number;
  integrity: number;
  throughput: number;
  warnFlag: boolean;
  recoveryAt: number;
  restartAt: number;
  phase: number;
}

const TASK_TITLES = [
  'Компиляция нейроматрицы',
  'Синхронизация кластера памяти',
  'Маршрутизация потока 7F',
  'Калибровка сенсорной сетки',
  'Оптимизация кэш-сегмента',
  'Проверка защитного контура',
  'Сборка интерфейсного генома',
  'Дефрагментация потоков',
  'Верификация ядра',
  'Индексация телеметрии',
];

const FAULT_REASONS = [
  'превышение порога целостности',
  'потеря синхронизации контура',
  'каскадная задержка пакетов',
  'переполнение буфера сегмента',
  'аномалия потока данных',
];

const AMBIENT_LINES = [
  'синхронизация потоков завершена',
  'перераспределение нагрузки ±3.2%',
  'кэш-сегмент 0x7F обновлён',
  'телеметрия сектора стабильна',
  'нейроматрица откалибрована',
  'проверка целостности контура OK',
  'маршрут оптимизирован, задержка −12ms',
  'регенерация буфера завершена',
  'наблюдение: отклонений не выявлено',
  'пакет метрик передан ядру',
];

const TICK_MS = 700;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

class AetherCore {
  private mods: SimModule[] = [];
  private logArr: LogEntry[] = [];
  private taskArr: TaskItem[] = [];
  private listeners = new Set<() => void>();
  private bus = new Map<string, Set<(payload?: unknown) => void>>();
  private seq = 0;
  private tSeq = 0;
  private tickN = 0;
  private uptimeSec = 0;
  private speedVal = 1;
  private pausedVal = false;
  private flowHistory: number[] = [];
  private snap!: CoreSnapshot;
  private counts: CoreCounts = { active: 0, busy: 0, running: 0, done: 0, faults: 0 };

  constructor() {
    // регистрация модулей
    this.mods = MODULE_DEFS.map((d, i) => ({
      ...d,
      status: 'active' as ModuleStatus,
      load: d.base * (0.8 + Math.random() * 0.35),
      integrity: 95 + Math.random() * 5,
      throughput: 0,
      warnFlag: false,
      recoveryAt: 0,
      restartAt: 0,
      phase: i * 1.7,
    }));

    // стартовый журнал
    this.pushLog('sys', 'CORE', 'AETHER CORE 2.7 · ядро инициализировано');
    this.pushLog('ok', 'CORE', 'шина событий развёрнута · подписчики подключены');
    this.pushLog('ok', 'CORE', 'реестр модулей: 7/7 · мониторинг активен');
    this.pushLog('sys', 'GD-06', 'периметр чист · защитный контур замкнут');
    this.pushLog('info', 'CORE', 'живая 3D-среда передана контуру визуализации');

    // стартовые задачи
    for (let i = 0; i < 3; i++) {
      const m = this.mods[i * 2];
      this.taskArr.push({
        id: ++this.tSeq,
        title: TASK_TITLES[i],
        moduleId: m.id,
        moduleCode: m.code,
        progress: 0.12 + Math.random() * 0.4,
        status: 'running',
      });
    }

    // прогрев истории потока
    const base = this.mods.reduce((s, m) => s + m.load * 900, 0);
    for (let i = 0; i < 48; i++) this.flowHistory.push(base * (0.85 + Math.random() * 0.3));

    this.rebuild();
    window.setInterval(this.step, TICK_MS);
  }

  // ── центральная шина событий ─────────────────────────────
  on(evt: string, cb: (payload?: unknown) => void): () => void {
    if (!this.bus.has(evt)) this.bus.set(evt, new Set());
    this.bus.get(evt)!.add(cb);
    return () => this.bus.get(evt)?.delete(cb);
  }

  private emit(evt: string, payload?: unknown) {
    this.bus.get(evt)?.forEach((cb) => cb(payload));
  }

  // ── единый API подписки для интерфейсов ──────────────────
  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };

  getSnapshot = (): CoreSnapshot => this.snap;

  // ── журнал событий ───────────────────────────────────────
  private pushLog(level: LogLevel, source: string, text: string) {
    this.logArr.push({ id: ++this.seq, ts: Date.now(), level, source, text });
    if (this.logArr.length > 140) this.logArr.splice(0, this.logArr.length - 140);
    this.emit('log', { level, source, text });
  }

  // ── главный цикл (с обработкой ошибок) ───────────────────
  private step = (): void => {
    if (this.pausedVal) return;
    try {
      this.simulate();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.pushLog('error', 'CORE', `перехвачено исключение: ${msg} · цикл продолжен`);
    }
    this.rebuild();
    this.notify();
    this.emit('tick', this.tickN);
  };

  private notify() {
    this.listeners.forEach((l) => l());
  }

  // ── симуляция живой системы ──────────────────────────────
  private simulate() {
    this.tickN++;
    this.uptimeSec += TICK_MS / 1000;
    const t = this.tickN;

    for (const m of this.mods) {
      // СБОЙ → изоляция → восстановление
      if (m.status === 'error') {
        m.load = Math.max(0.03, m.load * 0.55);
        m.throughput = Math.round(m.load * 900);
        if (t >= m.recoveryAt) {
          m.status = 'recovering';
          this.pushLog('sys', m.code, `протокол восстановления · целостность ${Math.round(m.integrity)}% → наращивание`);
        }
        continue;
      }
      if (m.status === 'recovering') {
        m.integrity = Math.min(100, m.integrity + 8 + Math.random() * 10);
        m.load = m.base * 0.45;
        m.throughput = Math.round(m.load * 900);
        if (m.integrity >= 100) {
          m.status = 'active';
          m.load = m.base;
          this.pushLog('ok', m.code, 'модуль восстановлен · целостность 100%');
          this.emit('module:recovered', m.id);
        }
        continue;
      }
      if (m.status === 'restarting') {
        m.load = 0.05;
        m.throughput = 0;
        if (t >= m.restartAt) {
          m.status = 'active';
          m.integrity = 100;
          m.load = m.base;
          this.pushLog('ok', m.code, 'перезапуск завершён · контур стабилен');
        }
        continue;
      }

      // живой дрейф нагрузки
      m.load = clamp(m.load + (m.base - m.load) * 0.07 + (Math.random() - 0.5) * 0.1, 0.05, 0.99);
      if (m.warnFlag && m.load < 0.7) {
        m.warnFlag = false;
        this.pushLog('info', m.code, 'нагрузка нормализована');
      } else if (!m.warnFlag && m.load > 0.9 && Math.random() < 0.4) {
        m.warnFlag = true;
        this.pushLog('warn', m.code, `перегрев контура · нагрузка ${Math.round(m.load * 100)}%`);
      }

      const running = this.taskArr.filter((x) => x.moduleId === m.id && x.status === 'running').length;
      m.status = m.warnFlag ? 'warning' : running >= 2 || m.load > 0.82 ? 'busy' : 'active';
      m.integrity = clamp(m.integrity + (98.5 - m.integrity) * 0.05 + (Math.random() - 0.5) * 0.6, 70, 100);
      m.throughput = Math.round(m.load * 900 + Math.random() * 60);

      // спонтанный сбой (редко)
      if (Math.random() < 0.016) this.fail(m, pick(FAULT_REASONS), false);
    }

    // ── задачи ──
    for (const task of this.taskArr) {
      if (task.status !== 'running') continue;
      const m = this.mods.find((x) => x.id === task.moduleId);
      if (!m) continue;
      if (m.status === 'error') {
        if (Math.random() < 0.08) {
          task.status = 'failed';
          this.pushLog('error', m.code, `задача прервана сбоем: ${task.title}`);
        }
        continue;
      }
      if (m.status === 'restarting') continue;
      task.progress += (0.05 + Math.random() * 0.16) * this.speedVal * (m.warnFlag ? 0.5 : 1);
      if (task.progress >= 1) {
        task.progress = 1;
        task.status = 'done';
        this.counts.done++;
        this.pushLog('ok', m.code, `задача выполнена: ${task.title}`);
      }
    }

    // чистка завершённых (держим хвост из 6)
    const finished = this.taskArr.filter((x) => x.status !== 'running');
    if (finished.length > 6) {
      const drop = new Set(finished.slice(0, finished.length - 6).map((x) => x.id));
      this.taskArr = this.taskArr.filter((x) => !drop.has(x.id));
    }

    // автопостановка задач
    const runningCount = this.taskArr.filter((x) => x.status === 'running').length;
    if (runningCount < 5 && Math.random() < 0.3) {
      const pool = this.mods.filter((x) => x.status === 'active' || x.status === 'busy' || x.status === 'warning');
      if (pool.length) {
        const m = pick(pool);
        const title = pick(TASK_TITLES);
        this.taskArr.push({ id: ++this.tSeq, title, moduleId: m.id, moduleCode: m.code, progress: 0, status: 'running' });
        this.pushLog('info', 'CORE', `новая задача → ${m.code}: ${title}`);
      }
    }

    // фоновая телеметрия
    if (Math.random() < 0.3) this.pushLog('info', pick(this.mods).code, pick(AMBIENT_LINES));
    if (t % 22 === 0) {
      const hasErr = this.mods.some((x) => x.status === 'error');
      this.pushLog('sys', 'CORE', hasErr ? `диагностический цикл #${t / 22}: зафиксированы отклонения` : `диагностический цикл #${t / 22}: отклонений нет`);
    }

    // история потока
    const flow = this.mods.reduce((s, m) => s + m.throughput, 0);
    this.flowHistory.push(flow);
    if (this.flowHistory.length > 48) this.flowHistory.shift();
  }

  // ── механизм сбоев и восстановления ──────────────────────
  private fail(m: SimModule, reason: string, operator: boolean) {
    m.status = 'error';
    m.warnFlag = false;
    m.integrity = 32 + Math.random() * 20;
    m.recoveryAt = this.tickN + 3 + Math.floor(Math.random() * 4);
    this.counts.faults++;
    this.pushLog('error', m.code, `СБОЙ · ${m.name}: ${reason}`);
    this.pushLog(
      'sys',
      'CORE',
      operator
        ? `инъекция сбоя (оператор) · ${m.code} изолирован · протокол восстановления активирован`
        : `ядро: ${m.code} изолирован · протокол восстановления активирован`,
    );
    this.emit('module:fault', m.id);
  }

  // ── публичный API оператора ──────────────────────────────
  injectFault = (id?: string): void => {
    const pool = this.mods.filter((m) => m.status !== 'error' && m.status !== 'restarting');
    const m = id ? this.mods.find((x) => x.id === id && x.status !== 'error') : pool.length ? pick(pool) : undefined;
    if (!m) return;
    this.fail(m, pick(FAULT_REASONS), true);
    this.rebuild();
    this.notify();
  };

  resetModule = (id: string): void => {
    const m = this.mods.find((x) => x.id === id);
    if (!m || m.status === 'restarting') return;
    m.status = 'restarting';
    m.restartAt = this.tickN + 3;
    this.pushLog('sys', 'CORE', `оператор: перезапуск модуля ${m.code}`);
    this.rebuild();
    this.notify();
  };

  spawnTask = (id?: string): void => {
    const pool = id
      ? this.mods.filter((x) => x.id === id && x.status !== 'error' && x.status !== 'restarting')
      : this.mods.filter((x) => x.status !== 'error' && x.status !== 'restarting');
    if (!pool.length) return;
    const m = pick(pool);
    const title = pick(TASK_TITLES);
    this.taskArr.push({ id: ++this.tSeq, title, moduleId: m.id, moduleCode: m.code, progress: 0, status: 'running' });
    this.pushLog('info', 'CORE', `оператор: задача → ${m.code}: ${title}`);
    this.rebuild();
    this.notify();
  };

  setSpeed = (s: number): void => {
    this.speedVal = s;
    this.pushLog('sys', 'CORE', `оператор: скорость симуляции ×${s}`);
    this.rebuild();
    this.notify();
  };

  togglePause = (): void => {
    this.pausedVal = !this.pausedVal;
    this.pushLog('sys', 'CORE', this.pausedVal ? 'оператор: симуляция приостановлена' : 'оператор: симуляция возобновлена');
    this.rebuild();
    this.notify();
  };

  // ── сборка снимка состояния ──────────────────────────────
  private rebuild() {
    const modules: ModuleState[] = this.mods.map((m) => ({
      id: m.id,
      code: m.code,
      name: m.name,
      role: m.role,
      status: m.status,
      load: m.load,
      integrity: m.integrity,
      throughput: m.throughput,
      pos: m.pos,
    }));
    this.counts.active = modules.filter((m) => m.status === 'active' || m.status === 'busy').length;
    this.counts.busy = modules.filter((m) => m.status === 'busy').length;
    this.counts.running = this.taskArr.filter((t) => t.status === 'running').length;

    this.snap = {
      tick: this.tickN,
      uptime: this.uptimeSec,
      speed: this.speedVal,
      paused: this.pausedVal,
      coreHealth: Math.round(modules.reduce((s, m) => s + m.integrity, 0) / modules.length),
      flow: modules.reduce((s, m) => s + m.throughput, 0),
      modules,
      log: this.logArr,
      tasks: this.taskArr,
      flowHistory: this.flowHistory,
      counts: this.counts,
    };
  }
}

// единственный экземпляр ядра — все подсистемы работают через него
export const aether = new AetherCore();
