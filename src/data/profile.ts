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
  /** 可选：对应的 GitHub 源码仓库地址 */
  repoUrl?: string;
}

export const profile = {
  /** 标题上方的小字，说明身份，不写口号 */
  eyebrow: '计算机科学与技术 · 大二在读',
  name: 'zxh_fries',
  intro: [
    '这里放两类内容：自己写的 AI 应用与系统小工具，以及算法题的错题复盘。',
    '工具会写清架构取舍、测试评测和已知局限；复盘只保留错因和可迁移的结论。',
  ],
};

/** 首屏三格事实，避免写成「技能列表」 */
export const facts = [
  { label: '方向', value: 'AI 应用工程、并发、图论' },
  { label: '在写', value: '本地化 AI 工作流与评测；并发组件测试；算法复盘' },
  { label: '工具', value: 'Python、TypeScript、C++17、FastAPI / Ollama' },
];

/** 作品：按当前重点与时间顺序排列 */
export const works: Work[] = [
  {
    title: '合同档案智能归档与合规预检',
    href: '/projects/contract-archive-workflow',
    period: '2026-09',
    date: '2026-12-12',
    summary:
      '面向隐私敏感文档的本地化 AI 归档与合规预检工作流。通过「文本层/OCR 提取 + 本地 DeepSeek 结构化分类 + 确定性规则校验 + 人工复核（Human-in-the-Loop）」替代高风险黑盒自动判断。',
    evidence: '4 类文档归档 · 4 类异常定位 · 11/11 合成基准分类准确 · 异常召回 4/4 · 5 项单测通过',
    tags: ['AI 工作流', 'Python', 'FastAPI', 'Ollama'],
    status: '可演示',
    repoUrl: 'https://github.com/zxh-350/contract-archive-workflow',
  },
  {
    title: '手办电商素材匹配与批量上货流水线',
    href: '/projects/sku-media-pipeline',
    period: '2026-11',
    date: '2026-12-12',
    summary:
      '源自 300+ SKU 真实电商场景的脱敏复现流水线。针对命名混乱的图片与拼装视频，采用「规则初筛 + 关键帧视觉特征/多模态二次匹配 + FFmpeg 单条容错粗剪 + 置信度人工抽检」，自动导出标准化上架清单并保留社媒人工发布风控边界。',
    evidence: '两阶段匹配 · 6/6 合成基准 Top-1 准确 · 6/6 FFmpeg 粗剪通过 · 2 项单测通过',
    tags: ['多模态流水线', 'Python', 'FFmpeg', 'FastAPI'],
    status: '可演示',
    repoUrl: 'https://github.com/zxh-350/sku-media-pipeline',
  },
  {
    title: '多岗位排班约束求解与回归校验',
    href: '/projects/csp-shift-scheduler',
    period: '2026-10',
    date: '2026-11-28',
    summary:
      '面向 77 人、3 类岗位、17 周轮值场景的脱敏排班工具。将 13 条散落规则形式化为 CSP 硬约束与公平性评分，结合 MRV 回溯剪枝与独立回归校验脚本实现分钟级零冲突重排。',
    evidence: '77 人 × 17 周 · 13 条约束 · 单周耗时 2–3h → 分钟级 · 累计迭代 18 版',
    tags: ['Python', 'CSP 约束求解', '回溯剪枝', '回归校验'],
    status: '可演示',
  },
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
    evidence: '10 组单元测试 · ThreadSanitizer 无报告 · 串行/并行结果一致性基准校验',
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

/** 技能：四组，不写额外说明 */
export const capabilities = [
  {
    group: 'AI 应用',
    items: [
      '本地大模型（Ollama / DeepSeek）',
      'Structured Output（Pydantic / JSON Schema）',
      'OCR 文本提取、视觉特征/多模态匹配与规则校验',
      'Human-in-the-Loop 复核 · 离线评测',
    ],
  },
  {
    group: '语言',
    items: ['Python（FastAPI、FFmpeg 自动化脚本）', 'TypeScript、React', 'C++17（STL、并发、CMake）'],
  },
  {
    group: '算法',
    items: ['图论：拓扑排序、最短路、虚拟节点优化', 'CSP 约束满足、搜索与剪枝', '动态规划', '对拍与反例构造'],
  },
  {
    group: '工程',
    items: ['单元测试、ThreadSanitizer', 'Git、GitHub Actions', 'Astro、Tailwind'],
  },
];

/** 「关于」页的时间线：只记做过什么，不写感受 */
export const timeline = [
  {
    period: '2026 秋',
    text: '完成合同归档 AI 工作流与手办电商素材匹配流水线的脱敏复现、离线评测及站内交互沙盒；同时为线程池与阻塞队列补上单元测试与 TSan 验证。',
  },
  {
    period: '2026 夏',
    text: '落地本地化合同档案归档与合规预检流水线（OCR + DeepSeek + 规则校验 + 人工复核）；销量回归项目把 CI 与 PI 分开并补残差诊断。',
  },
  {
    period: '2026 春',
    text: '算法复盘固定成六段结构；AlgoLens 做成可步进的演示，违规判定改为由数据计算。',
  },
  {
    period: '2025 冬',
    text: '图论与搜索集中刷题，开始记录错因和可迁移的结论。',
  },
];
