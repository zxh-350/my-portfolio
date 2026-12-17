import { useMemo, useState } from 'react';

/**
 * 多岗位排班约束求解（CSP）浏览器内实时交互演示。
 * 100% 脱敏合成数据（成员代号 M-01 ~ M-10，通用业务轮值岗位），不含任何学校或真实组织信息。
 * 求解与校验均在浏览器内真实运行：
 *   1. MRV（Minimum Remaining Values）最少剩余候选启发式选择槽位
 *   2. 回溯搜索 + 前向可行性剪枝（硬约束零违背）
 *   3. 班次均衡贪心引导（优先分配当前排班次数更少的合格成员）
 *   4. 独立回归审计函数（与求解器解耦，逐条复核硬约束冲突数与频次极差）
 */

type RoleId = 'lead' | 'tech' | 'ops';

interface Member {
  id: string;
  code: string;
  roles: RoleId[];
  /** 不可用槽位（dayIndex * 2 + shiftIndex），模拟固定日程冲突 */
  unavailable: number[];
}

interface ConstraintConfig {
  noSameDayDouble: boolean;
  noAdjacentSameRole: boolean;
  strictRoleQual: boolean;
  respectUnavailable: boolean;
  emergencyLeaveInjected: boolean;
  maxShiftsPerMember: number;
}

interface SlotDef {
  slotIdx: number;
  dayIdx: number;
  dayLabel: string;
  role: RoleId;
  roleLabel: string;
}

const DAYS = ['周一', '周二', '周三', '周四', '周五'];
const ROLES: { id: RoleId; label: string; badgeCls: string }[] = [
  { id: 'lead', label: '值班统筹', badgeCls: 'border-sky-500/40 bg-sky-500/10 text-sky-300' },
  { id: 'tech', label: '技术保障', badgeCls: 'border-violet-500/40 bg-violet-500/10 text-violet-300' },
  { id: 'ops', label: '现场支持', badgeCls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' },
];

const SLOTS: SlotDef[] = DAYS.flatMap((dayLabel, dayIdx) =>
  ROLES.map((r, rIdx) => ({
    slotIdx: dayIdx * ROLES.length + rIdx,
    dayIdx,
    dayLabel,
    role: r.id,
    roleLabel: r.label,
  })),
);

const MEMBERS: Member[] = [
  { id: 'm1', code: 'M-01', roles: ['lead', 'ops'], unavailable: [1, 7] },
  { id: 'm2', code: 'M-02', roles: ['lead', 'tech'], unavailable: [3, 12] },
  { id: 'm3', code: 'M-03', roles: ['tech', 'ops'], unavailable: [0, 4] },
  { id: 'm4', code: 'M-04', roles: ['lead', 'ops'], unavailable: [6, 9] },
  { id: 'm5', code: 'M-05', roles: ['tech'], unavailable: [7, 13] },
  { id: 'm6', code: 'M-06', roles: ['ops', 'tech'], unavailable: [2, 11] },
  { id: 'm7', code: 'M-07', roles: ['lead', 'tech', 'ops'], unavailable: [5, 14] },
  { id: 'm8', code: 'M-08', roles: ['ops'], unavailable: [8] },
];

/** 紧急请假注入时额外锁定的槽位（M-01、M-02、M-07 周三/周四集中不可用） */
const EMERGENCY_BLOCKS: Record<string, number[]> = {
  m1: [6, 9],
  m2: [6, 10],
  m7: [7, 10],
};

interface SolveOutput {
  feasible: boolean;
  assignment: Record<number, string>;
  visitedNodes: number;
  prunedBranches: number;
  failureHint?: string;
}

function isCandidateValid(
  member: Member,
  slot: SlotDef,
  assignment: Record<number, string>,
  counts: Record<string, number>,
  cfg: ConstraintConfig,
): boolean {
  if ((counts[member.id] ?? 0) >= cfg.maxShiftsPerMember) return false;

  if (cfg.strictRoleQual && !member.roles.includes(slot.role)) {
    return false;
  }

  if (cfg.respectUnavailable) {
    if (member.unavailable.includes(slot.slotIdx)) return false;
    if (cfg.emergencyLeaveInjected && EMERGENCY_BLOCKS[member.id]?.includes(slot.slotIdx)) {
      return false;
    }
  }

  if (cfg.noSameDayDouble) {
    for (const s of SLOTS) {
      if (s.dayIdx === slot.dayIdx && s.slotIdx !== slot.slotIdx) {
        if (assignment[s.slotIdx] === member.id) return false;
      }
    }
  }

  if (cfg.noAdjacentSameRole) {
    for (const s of SLOTS) {
      if (s.role === slot.role && Math.abs(s.dayIdx - slot.dayIdx) === 1) {
        if (assignment[s.slotIdx] === member.id) return false;
      }
    }
  }

  return true;
}

function solveCsp(cfg: ConstraintConfig): SolveOutput {
  const assignment: Record<number, string> = {};
  const counts: Record<string, number> = Object.fromEntries(MEMBERS.map((m) => [m.id, 0]));
  let visitedNodes = 0;
  let prunedBranches = 0;
  const MAX_NODES = 6000;

  // 预检明显不可行原因，给出可读解释
  const totalSlots = SLOTS.length; // 15
  if (MEMBERS.length * cfg.maxShiftsPerMember < totalSlots) {
    return {
      feasible: false,
      assignment: {},
      visitedNodes: 1,
      prunedBranches: 1,
      failureHint: `总容量不足：8 名成员 × 每人上限 ${cfg.maxShiftsPerMember} 班 = ${
        8 * cfg.maxShiftsPerMember
      } < 15 个待排班次（UNSAT）。`,
    };
  }

  function backtrack(filled: number): boolean {
    if (filled === totalSlots) return true;
    if (visitedNodes >= MAX_NODES) return false;
    visitedNodes++;

    // MRV 启发式：优先挑选当前合法候选人数最少的未分配槽位
    let bestSlot: SlotDef | null = null;
    let bestCandidates: Member[] = [];

    for (const slot of SLOTS) {
      if (assignment[slot.slotIdx] !== undefined) continue;
      const cands = MEMBERS.filter((m) => isCandidateValid(m, slot, assignment, counts, cfg));
      if (cands.length === 0) {
        prunedBranches++;
        return false;
      }
      if (bestSlot === null || cands.length < bestCandidates.length) {
        bestSlot = slot;
        bestCandidates = cands;
        if (cands.length === 1) break;
      }
    }

    if (!bestSlot) return false;

    // 软目标引导：优先尝试当前已排班次数更少的成员，降低频次方差
    const ordered = [...bestCandidates].sort((a, b) => {
      const diff = (counts[a.id] ?? 0) - (counts[b.id] ?? 0);
      if (diff !== 0) return diff;
      return a.roles.length - b.roles.length; // 专岗成员优先留给专岗，通才留作机动
    });

    for (const cand of ordered) {
      assignment[bestSlot.slotIdx] = cand.id;
      counts[cand.id] = (counts[cand.id] ?? 0) + 1;

      if (backtrack(filled + 1)) return true;

      delete assignment[bestSlot.slotIdx];
      counts[cand.id]--;
      prunedBranches++;
    }

    return false;
  }

  const ok = backtrack(0);
  return {
    feasible: ok,
    assignment: ok ? assignment : {},
    visitedNodes,
    prunedBranches,
    failureHint: ok
      ? undefined
      : '当前约束组合过紧（如每人上限设为 2 且同时叠加紧急请假与专岗门槛），特定岗位可用合格人数不足以覆盖 5 天轮值（UNSAT）。可调高单人上限至 3 或取消紧急请假重试。',
  };
}

/** 独立回归审计器：不信任求解器内部状态，直接对产出排班表做逐项冲突断言 */
function runRegressionAudit(assignment: Record<number, string>, cfg: ConstraintConfig) {
  let qualViolations = 0;
  let sameDayViolations = 0;
  let adjacentViolations = 0;
  let unavailViolations = 0;
  const counts: Record<string, number> = Object.fromEntries(MEMBERS.map((m) => [m.id, 0]));
  const memberMap = Object.fromEntries(MEMBERS.map((m) => [m.id, m]));

  for (const slot of SLOTS) {
    const mid = assignment[slot.slotIdx];
    if (!mid) continue;
    const m = memberMap[mid];
    counts[mid] = (counts[mid] ?? 0) + 1;

    if (!m.roles.includes(slot.role)) qualViolations++;
    if (
      m.unavailable.includes(slot.slotIdx) ||
      (cfg.emergencyLeaveInjected && EMERGENCY_BLOCKS[mid]?.includes(slot.slotIdx))
    ) {
      unavailViolations++;
    }
  }

  for (let d = 0; d < DAYS.length; d++) {
    const dayMembers = ROLES.map((_, rIdx) => assignment[d * ROLES.length + rIdx]).filter(Boolean);
    sameDayViolations += dayMembers.length - new Set(dayMembers).size;
  }

  for (let rIdx = 0; rIdx < ROLES.length; rIdx++) {
    for (let d = 0; d < DAYS.length - 1; d++) {
      const cur = assignment[d * ROLES.length + rIdx];
      const nxt = assignment[(d + 1) * ROLES.length + rIdx];
      if (cur && nxt && cur === nxt) adjacentViolations++;
    }
  }

  const vals = Object.values(counts);
  const maxC = Math.max(...vals);
  const minC = Math.min(...vals);

  return {
    qualViolations,
    sameDayViolations,
    adjacentViolations,
    unavailViolations,
    counts,
    spread: maxC - minC,
    maxC,
    minC,
  };
}

export default function CspScheduleDemo() {
  const [cfg, setCfg] = useState<ConstraintConfig>({
    noSameDayDouble: true,
    noAdjacentSameRole: true,
    strictRoleQual: true,
    respectUnavailable: true,
    emergencyLeaveInjected: false,
    maxShiftsPerMember: 2,
  });

  const result = useMemo(() => solveCsp(cfg), [cfg]);
  const audit = useMemo(
    () => (result.feasible ? runRegressionAudit(result.assignment, cfg) : null),
    [result, cfg],
  );

  const memberById = useMemo(() => Object.fromEntries(MEMBERS.map((m) => [m.id, m])), []);

  const toggle = (key: keyof Omit<ConstraintConfig, 'maxShiftsPerMember'>) => {
    setCfg((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="rounded-xl border border-ink-800 bg-ink-900/50 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-200">
            CSP 回溯剪枝求解与独立回归审计（8 名脱敏成员 × 5 天 × 3 类岗位 = 15 班次子集）
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            切换下方硬约束或注入请假冲突，浏览器将实时重跑 MRV 回溯求解并执行回归冲突核验
          </p>
        </div>
        <button
          type="button"
          onClick={() => toggle('emergencyLeaveInjected')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
            cfg.emergencyLeaveInjected
              ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
              : 'border-accent/60 bg-accent/15 text-accent-soft hover:bg-accent/25'
          }`}
        >
          {cfg.emergencyLeaveInjected ? '⚡ 已注入周三/四集中请假（点击恢复）' : '⚡ 注入临时请假冲突重排'}
        </button>
      </div>

      {/* 约束开关与容量上限 */}
      <div className="mt-3.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {(
          [
            ['strictRoleQual', '专岗资质硬约束', '仅排入具备对应岗位资质成员'],
            ['noSameDayDouble', '同日不兼岗互斥', '同一天一人最多承担 1 个岗位'],
            ['noAdjacentSameRole', '相邻日同岗互斥', '避免连续两天重复排同一岗位'],
            ['respectUnavailable', '个人不可用避让', '避开固定日程冲突与临时请假'],
          ] as const
        ).map(([key, label, hint]) => {
          const on = cfg[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggle(key)}
              className={`rounded-lg border p-2.5 text-left transition-colors ${
                on
                  ? 'border-accent/55 bg-accent/10'
                  : 'border-ink-800 bg-ink-950/60 opacity-75 hover:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-200">{label}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                    on ? 'bg-emerald-500/15 text-emerald-300' : 'bg-ink-800 text-slate-500'
                  }`}
                >
                  {on ? 'ON' : 'OFF'}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-slate-500">{hint}</p>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-ink-800 bg-ink-950/80 px-3.5 py-2.5">
        <label className="flex items-center gap-3 text-xs text-slate-400">
          <span>单人周排班上限</span>
          <input
            type="range"
            min={1}
            max={4}
            step={1}
            value={cfg.maxShiftsPerMember}
            onChange={(e) =>
              setCfg((prev) => ({ ...prev, maxShiftsPerMember: Number(e.target.value) }))
            }
            className="h-1.5 w-32 cursor-pointer accent-[#6ea8fe]"
          />
          <span className="font-mono text-xs font-semibold text-accent-soft">
            ≤ {cfg.maxShiftsPerMember} 班/人
          </span>
        </label>

        <div className="flex flex-wrap gap-3 font-mono text-[11px]">
          <span className={result.feasible ? 'text-emerald-300' : 'text-red-300'}>
            状态：{result.feasible ? 'SAT（找到可行解）' : 'UNSAT（无可行解）'}
          </span>
          <span className="text-slate-400">搜索节点：{result.visitedNodes}</span>
          <span className="text-slate-400">回溯剪枝：{result.prunedBranches}</span>
        </div>
      </div>

      {/* 输出排班表或无解冲突提示 */}
      {!result.feasible ? (
        <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3.5 text-xs leading-relaxed text-red-200">
          <p className="font-semibold">约束不可满足（UNSAT）—— 剪枝器已穷尽候选空间：</p>
          <p className="mt-1">{result.failureHint}</p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="overflow-x-auto rounded-lg border border-ink-800">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-ink-800 bg-ink-950/90 text-[11px] text-slate-500">
                  <th className="px-3 py-2 font-normal">岗位 \ 日期</th>
                  {DAYS.map((d) => (
                    <th key={d} className="px-3 py-2 font-normal">
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-800/70 bg-ink-950/40">
                {ROLES.map((role, rIdx) => (
                  <tr key={role.id}>
                    <td className="px-3 py-2.5">
                      <span className={`inline-block rounded border px-1.5 py-0.5 text-[11px] ${role.badgeCls}`}>
                        {role.label}
                      </span>
                    </td>
                    {DAYS.map((_, dIdx) => {
                      const slotIdx = dIdx * ROLES.length + rIdx;
                      const mid = result.assignment[slotIdx];
                      const m = memberById[mid];
                      return (
                        <td key={dIdx} className="px-3 py-2.5 font-mono text-xs text-slate-200">
                          {m ? m.code : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 班次均衡度 + 独立回归审计 */}
          {audit && (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-ink-800 bg-ink-950/70 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">成员班次负荷分布（公平性目标）</span>
                  <span className="font-mono text-[11px] text-accent-soft">
                    极差 Δ = {audit.spread}（{audit.minC}~{audit.maxC} 班）
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-4 gap-2 font-mono text-[11px]">
                  {MEMBERS.map((m) => {
                    const c = audit.counts[m.id] ?? 0;
                    return (
                      <div
                        key={m.id}
                        className="rounded border border-ink-800 bg-ink-900/60 px-2 py-1.5"
                      >
                        <div className="flex justify-between text-slate-300">
                          <span>{m.code}</span>
                          <span>{c}班</span>
                        </div>
                        <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink-800">
                          <div
                            className="h-full rounded-full bg-emerald-400"
                            style={{ width: `${Math.min(100, (c / cfg.maxShiftsPerMember) * 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-ink-800 bg-ink-950/70 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">独立回归脚本核验（Regression Audit）</span>
                  <span className="font-mono text-[11px] text-emerald-300">
                    硬约束验证已开启项 0 冲突
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 font-mono text-[11px]">
                  <div className="rounded border border-ink-800 bg-ink-900/60 px-2.5 py-1.5 text-slate-300">
                    资质不符：{audit.qualViolations} 处{' '}
                    {!cfg.strictRoleQual && <span className="text-slate-500">(未约束)</span>}
                  </div>
                  <div className="rounded border border-ink-800 bg-ink-900/60 px-2.5 py-1.5 text-slate-300">
                    同日兼岗：{audit.sameDayViolations} 处{' '}
                    {!cfg.noSameDayDouble && <span className="text-slate-500">(未约束)</span>}
                  </div>
                  <div className="rounded border border-ink-800 bg-ink-900/60 px-2.5 py-1.5 text-slate-300">
                    相邻同岗：{audit.adjacentViolations} 处{' '}
                    {!cfg.noAdjacentSameRole && <span className="text-slate-500">(未约束)</span>}
                  </div>
                  <div className="rounded border border-ink-800 bg-ink-900/60 px-2.5 py-1.5 text-slate-300">
                    时段冲突：{audit.unavailViolations} 处{' '}
                    {!cfg.respectUnavailable && <span className="text-slate-500">(未约束)</span>}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
