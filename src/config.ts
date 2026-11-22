/**
 * 站点级配置：文案、导航、联系方式。
 * 带「占位」注释的字段需要替换成真实信息。
 */

export const site = {
  name: 'zxh_fries',
  author: 'zxh_fries',
  // 首页标题（备用；首页正文的文案在 src/data/profile.ts）
  tagline: '计算机科学与技术，大二。这里放算法复盘和几个自己写的工具。',
  description:
    '计算机科学与技术专业大二的个人站：算法题的错误复盘，以及自己写的工具（C++ 线程池、AlgoLens、销量回归区间）。',
  email: 'you@example.com', // 占位
  github: 'https://github.com/your-name', // 占位
  // 仅作兜底：真实部署时 canonical 用 Astro.site（来自 astro.config 的 site / SITE_URL 环境变量）。
  url: 'https://zxh-350.github.io/my-portfolio',
};

export const nav = [
  { href: '/', label: '首页' },
  { href: '/projects', label: '作品' },
  { href: '/notes', label: '笔记' },
  { href: '/about', label: '关于' },
];
