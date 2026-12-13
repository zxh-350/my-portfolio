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
    '计算机科学与技术专业大二的个人站：AI 应用工作流、C++ 并发组件、算法错题复盘与可复现小工具。',
  // 邮箱留空则页面上不显示；填了才会渲染
  // 邮箱拆分存储：静态 HTML 中不出现完整地址，由 CopyEmail 组件在运行时拼接
  emailUser: 'zxh.fries',
  emailDomain: 'foxmail.com',
  email: 'zxh.fries@foxmail.com',
  github: 'https://github.com/zxh-350',
  // 仅作兜底：真实部署时 canonical 用 Astro.site（来自 astro.config 的 site / SITE_URL 环境变量）。
  url: 'https://zxh-350.github.io/my-portfolio',
};

export const nav = [
  { href: '/', label: '首页' },
  { href: '/projects', label: '作品' },
  { href: '/notes', label: '笔记' },
  { href: '/os', label: '操作系统' },
  { href: '/about', label: '关于' },
];
