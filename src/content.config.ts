import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/**
 * 算法笔记：按「错误复盘」写。
 * 六段式结构（题目 / 我的错误 / 为什么错 / 正确逻辑 / 可迁移模式 / AI 如何帮我）
 * 直接写在正文里用 h2 分段，这里只声明卡片和详情页需要的元数据。
 */
const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string(),
    // 题目出处，如「洛谷 P1038」
    source: z.string().optional(),
    // 复盘的题目标题
    problem: z.string().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

/** 作品：项目条目，供「作品」列表页读取。 */
const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string(),
    tags: z.array(z.string()).default([]),
    // 项目详情页路径（可选）
    href: z.string().optional(),
    status: z.string().default('实验'),
    draft: z.boolean().default(false),
  }),
});

/** 操作系统专栏：CSAPP 逐章笔记，供 /os 目录与进度卡读取。 */
const os = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/os' }),
  schema: z.object({
    title: z.string(),
    // 如 "Ch.8" / "Ch.10" / "Lab"
    chapter: z.string(),
    // 章节排序，避免乱序
    order: z.number().default(99),
    status: z.enum(['进行中', '已完结', '实验']).default('进行中'),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    summary: z.string(),
    tags: z.array(z.string()).default([]),
  }),
});

export const collections = { notes, projects, os };
