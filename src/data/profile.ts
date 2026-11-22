/**
 * 首页与「作品」「关于」共用的数据（单一来源，改一处三处生效）。
 *
 * 写作原则：
 *   - 只写可核对的事实：数量、指标、局限、用到的技术。
 *   - 不写评价性形容词（「优秀」「强大」「热爱」「精通」）。
 *   - 结论尽量让数据自己说，句子保持陈述句，不加感叹与口号。
 */

export interface Work {
  title: string;
  href: string;
  /** 展示用的时间标签 */
  period: string;
  /** 排序与「最近更新」用 */
  date: string;
  summary: string;
  /** 可核对的一条指标，放在等宽字体里 */
  evidence: string;
  tags: string[];
  status: string;
}

export const profile = {
  /** 标题上方的小字，说明身份，不写口号 */
  eyebrow: '计算机科学与技术 · 大二在读',
  name: 'zxh_fries',
  intro: [
    '这里放两类内容：算法题的错题复盘，和几个自己写的工具。',
    '复盘写错因和可迁移的结论；工具有测试、基准，以及写清楚的局限。',
  ],
};

/** 首屏三格事实，避免写成「技能列表」 */
export const facts = [
  { label: '方向', value: '图论、并发、AI 应用' },
  { label: '在写', value: '并发组件的测试与基准；算法复盘' },
  { label: '工具', value: 'C++17、TypeScript、Python' },
];

/** 作品：按日期倒序 */
export const works: Work[] = [
  {
    title: '并发实验：从崩溃到 97% CPU',
    href: '/projects/concurrency-lab',
    period: '2026-11',
    date: '2026-11-22',
    summary:
      '两个线程共享一个 deque 的逐步实验。从无锁导致的堆损坏，到用 ThreadSanitizer 定位竞争，再到加锁后出现的忙等——每步都留下报错原文和采样数据。',
    evidence: '8 次跑崩 6 次 · TSan 12 条警告 → 0 条 · 忙等线程 CPU 97.5%',
    tags: ['C++', '并发', '调试'],
    status: '实验记录',
  },
  {
    title: 'C++17 线程池与阻塞队列',
    href: '/projects/cpp-thread-pool',
    period: '2026-11',
    date: '2026-11-21',
    summary:
      '有界阻塞队列，以及直接复用它搭出的线程池。队列、锁、条件变量均为手写，没有引入第三方并发库；关闭语义和背压各自有单独处理。',
    evidence: '10 组单元测试 · ThreadSanitizer 无报告 · 10000 任务 / 16 线程 15.29x',
    tags: ['C++', '并发', 'CMake'],
    status: '可复现',
  },
  {
    title: '销量回归与预测区间',
    href: '/projects/ci-pi-demo',
    period: '2026-07',
    date: '2026-07-05',
    summary:
      '40 商品 × 26 周的面板回归，用来回答「下一周可能卖多少」。把区间拆成均值用的 CI 和单次观测用的 PI，并补了残差诊断。',
    evidence: 'CI 宽 11.25 · PI 宽 148.24 · PI/CI ≈ 13.2 · 残差三联图',
    tags: ['回归', '统计', '可视化'],
    status: '可演示',
  },
  {
    title: 'AlgoLens',
    href: '/projects/algo-lens',
    period: '2026-02',
    date: '2026-02-10',
    summary:
      '对拍反例的演示工具。读入预置 trace，逐步显示图、变量和违规边。违规由事件数据算出来，不是预先标注的结论。',
    evidence: '5 类事件 · 28 步 trace · 4 次违规定位到 step 12 / 15 / 18 / 21',
    tags: ['React', 'SVG', '教学'],
    status: '可演示',
  },
];

/** 能力：按「手写过、跑通过」收录，不做熟练度排序 */
export const capabilities = [
  {
    group: '语言',
    note: '手写过、跑通过',
    items: ['C++17（STL、并发、CMake）', 'TypeScript、React', 'Python'],
  },
  {
    group: '算法',
    note: '按题记录错因',
    items: ['图论：拓扑排序、最短路', '搜索与剪枝', '动态规划', '对拍与反例构造'],
  },
  {
    group: '工程',
    note: '写完会验证',
    items: ['单元测试、ThreadSanitizer', 'Git、GitHub Actions', 'Astro、Tailwind'],
  },
];

/** 「关于」页的时间线：只记做过什么，不写感受 */
export const timeline = [
  { period: '2026 秋', text: '线程池与阻塞队列补上单元测试、ThreadSanitizer 与基准脚本，把关闭语义和虚假唤醒的边界写进记录。' },
  { period: '2026 夏', text: '销量回归：把 CI 与 PI 分开，补残差诊断与区间宽度曲线；结论按保守口径取。' },
  { period: '2026 春', text: '算法复盘固定成六段结构；AlgoLens 做成可步进的演示，违规判定改为由数据计算。' },
  { period: '2025 冬', text: '图论与搜索集中刷题，开始记录错因和可迁移的结论。' },
];
