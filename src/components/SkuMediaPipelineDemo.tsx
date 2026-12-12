import { useMemo, useState } from 'react';

type MatchStage = 'Stage 1 · 规则初筛' | 'Stage 2 · 视觉特征匹配';
type ReviewAction = 'auto' | 'pending' | 'approved' | 'reassign';

interface SkuItem {
  skuId: string;
  skuName: string;
  priceCny: number;
  imgPath: string;
  vidPath: string;
  stage: MatchStage;
  rgbCosine: number;
  dhashScore: number;
  confidence: number;
  swatchBg: string;
  swatchAccent: string;
  ffmpegSpec: string;
}

const SAMPLE_SKUS: SkuItem[] = [
  {
    skuId: 'SKU-001',
    skuName: '苍蓝机甲 1/7',
    priceCny: 368,
    imgPath: 'batch_a/A01_苍蓝机甲_成品.png',
    vidPath: 'batch_a/A01_assemble_raw.mp4',
    stage: 'Stage 1 · 规则初筛',
    rgbCosine: 0.96,
    dhashScore: 0.94,
    confidence: 0.98,
    swatchBg: '#143e82',
    swatchAccent: '#64d2ff',
    ffmpegSpec: '1.5s 成品图片头 + 1.5x 拼装主段 + 脱敏水印',
  },
  {
    skuId: 'SKU-002',
    skuName: '赤焰武士典藏款',
    priceCny: 429,
    imgPath: 'batch_a/B04_赤焰武士_成品.png',
    vidPath: 'batch_a/B04_build_v1.mp4',
    stage: 'Stage 1 · 规则初筛',
    rgbCosine: 0.95,
    dhashScore: 0.93,
    confidence: 0.97,
    swatchBg: '#961c24',
    swatchAccent: '#ffc43d',
    ffmpegSpec: '1.5s 成品图片头 + 1.5x 拼装主段 + 脱敏水印',
  },
  {
    skuId: 'SKU-003',
    skuName: '翠影游侠标准款',
    priceCny: 259,
    imgPath: 'batch_b/C06_翠影游侠_成品.png',
    vidPath: 'batch_b/C06_assemble_final.mp4',
    stage: 'Stage 1 · 规则初筛',
    rgbCosine: 0.94,
    dhashScore: 0.91,
    confidence: 0.96,
    swatchBg: '#126c48',
    swatchAccent: '#a5f3b4',
    ffmpegSpec: '1.5s 成品图片头 + 1.5x 拼装主段 + 脱敏水印',
  },
  {
    skuId: 'SKU-004',
    skuName: '星尘法师限定版',
    priceCny: 499,
    imgPath: 'unsorted_imgs/IMG_8821.png',
    vidPath: 'unsorted_vids/vid_clip_09.mp4',
    stage: 'Stage 2 · 视觉特征匹配',
    rgbCosine: 0.89,
    dhashScore: 0.84,
    confidence: 0.87,
    swatchBg: '#5c2691',
    swatchAccent: '#f4a2ff',
    ffmpegSpec: '1.5s 成品图片头 + 1.5x 拼装主段 + 脱敏水印',
  },
  {
    skuId: 'SKU-005',
    skuName: '琥珀重装机兵',
    priceCny: 389,
    imgPath: 'unsorted_imgs/DSC_0412.png',
    vidPath: 'unsorted_vids/clip_raw_02.mp4',
    stage: 'Stage 2 · 视觉特征匹配',
    rgbCosine: 0.82,
    dhashScore: 0.74,
    confidence: 0.78,
    swatchBg: '#af6912',
    swatchAccent: '#fff0aa',
    ffmpegSpec: '1.5s 成品图片头 + 1.5x 拼装主段 + 脱敏水印',
  },
  {
    skuId: 'SKU-006',
    skuName: '霜白圣骑标准款',
    priceCny: 319,
    imgPath: 'unsorted_imgs/PXL_9903.png',
    vidPath: 'unsorted_vids/raw_video_07.mp4',
    stage: 'Stage 2 · 视觉特征匹配',
    rgbCosine: 0.76,
    dhashScore: 0.69,
    confidence: 0.73,
    swatchBg: '#334155',
    swatchAccent: '#e2e8f0',
    ffmpegSpec: '1.5s 成品图片头 + 1.5x 拼装主段 + 脱敏水印',
  },
];

const PIPELINE_STEPS = [
  { id: 1, label: 'Stage 1 规则初筛', detail: '目录层级与前缀命中规范素材' },
  { id: 2, label: 'Stage 2 视觉匹配', detail: '关键帧 RGB 直方图 + dHash / VLM' },
  { id: 3, label: 'FFmpeg 批处理粗剪', detail: '1.5s 片头 + 1.5x 倍速 + 水印' },
  { id: 4, label: '导出与风控标记', detail: '生成 CSV 清单，社媒人工发布' },
];

export default function SkuMediaPipelineDemo() {
  const [threshold, setThreshold] = useState<number>(0.8);
  const [completedStep, setCompletedStep] = useState<number>(4);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [manualOverrides, setManualOverrides] = useState<Record<string, 'approved' | 'reassign'>>({});
  const [showCsv, setShowCsv] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const handleRun = () => {
    if (isRunning) return;
    setIsRunning(true);
    setCompletedStep(1);
    setCopied(false);
    window.setTimeout(() => setCompletedStep(2), 240);
    window.setTimeout(() => setCompletedStep(3), 520);
    window.setTimeout(() => {
      setCompletedStep(4);
      setIsRunning(false);
    }, 820);
  };

  const getStatus = (sku: SkuItem): ReviewAction => {
    if (sku.confidence >= threshold) return 'auto';
    return manualOverrides[sku.skuId] ?? 'pending';
  };

  const setOverride = (skuId: string, val: 'approved' | 'reassign') => {
    setManualOverrides((prev) => ({ ...prev, [skuId]: val }));
    setCopied(false);
  };

  const stats = useMemo(() => {
    let autoCount = 0;
    let pendingCount = 0;
    let approvedCount = 0;
    let reassignCount = 0;
    for (const s of SAMPLE_SKUS) {
      const st = getStatus(s);
      if (st === 'auto') autoCount++;
      else if (st === 'pending') pendingCount++;
      else if (st === 'approved') approvedCount++;
      else reassignCount++;
    }
    return { autoCount, pendingCount, approvedCount, reassignCount };
  }, [threshold, manualOverrides]);

  const csvContent = useMemo(() => {
    const header =
      'sku_id,sku_name,price_cny,match_stage,confidence,review_status,output_video,social_publish_mode';
    const rows = SAMPLE_SKUS.map((s) => {
      const st = getStatus(s);
      const statusStr =
        st === 'auto'
          ? 'auto_approved'
          : st === 'approved'
            ? 'human_approved'
            : st === 'reassign'
              ? 'needs_reassign'
              : 'pending_review';
      return `${s.skuId},${s.skuName},${s.priceCny.toFixed(2)},${
        s.stage.startsWith('Stage 1') ? 'rule_prefilter' : 'visual_secondary'
      },${s.confidence.toFixed(2)},${statusStr},rendered/${s.skuId}_roughcut.mp4,manual_only_risk_control`;
    });
    return [header, ...rows].join('\n');
  }, [threshold, manualOverrides]);

  const handleCopyCsv = async () => {
    try {
      await navigator.clipboard.writeText(csvContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-xl border border-ink-800 bg-ink-900/50 p-4 sm:p-5">
      {/* 顶部控制栏：置信度阈值滑杆 + 运行按钮 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-200">
            置信度路由阈值调节（实时重算人工抽检队列）
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            低于阈值的素材自动进入 pending_review 队列；纯前端模拟，零后端请求
          </p>
        </div>
        <button
          type="button"
          onClick={handleRun}
          disabled={isRunning}
          className="rounded-lg border border-accent/60 bg-accent/15 px-3.5 py-1.5 text-xs font-medium text-accent-soft transition-colors hover:bg-accent/25 disabled:opacity-50"
        >
          {isRunning ? '流水线运行中…' : '▶ 重新运行匹配与粗剪'}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4 rounded-lg border border-ink-800 bg-ink-950/80 px-3.5 py-2.5">
        <label className="flex flex-1 items-center gap-3 text-xs text-slate-400">
          <span className="shrink-0">自动通过阈值</span>
          <input
            type="range"
            min={0.65}
            max={0.95}
            step={0.01}
            value={threshold}
            onChange={(e) => {
              setThreshold(Number(e.target.value));
              setCopied(false);
            }}
            className="h-1.5 w-full max-w-[220px] cursor-pointer accent-[#6ea8fe]"
          />
          <span className="w-10 font-mono text-xs font-semibold text-accent-soft">
            {threshold.toFixed(2)}
          </span>
        </label>
        <div className="flex flex-wrap gap-3 font-mono text-[11px]">
          <span className="text-emerald-300">自动通过 {stats.autoCount}</span>
          <span className="text-amber-300">待抽检 {stats.pendingCount}</span>
          <span className="text-sky-300">人工确认 {stats.approvedCount}</span>
          {stats.reassignCount > 0 && (
            <span className="text-red-300">待重配 {stats.reassignCount}</span>
          )}
        </div>
      </div>

      {/* 4 阶段流水线进度 */}
      <div className="mt-4 grid gap-2 sm:grid-cols-4">
        {PIPELINE_STEPS.map((step) => {
          const done = completedStep >= step.id;
          const active = isRunning && completedStep === step.id;
          return (
            <div
              key={step.id}
              className={`rounded-lg border p-2.5 transition-colors ${
                done
                  ? 'border-emerald-500/35 bg-emerald-500/5'
                  : active
                    ? 'border-accent/50 bg-accent/10'
                    : 'border-ink-800 bg-ink-950/60'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[11px] text-slate-500">0{step.id}</span>
                <span
                  className={`font-mono text-[10px] ${
                    done ? 'text-emerald-300' : active ? 'text-accent-soft' : 'text-slate-600'
                  }`}
                >
                  {done ? '完成' : active ? '执行中' : '待运行'}
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-slate-200">{step.label}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{step.detail}</p>
            </div>
          );
        })}
      </div>

      {/* SKU 匹配结果与人工抽检表 */}
      <div className="mt-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-200">
            6 组脱敏合成 SKU 匹配结果与抽检工作台
          </h3>
          <button
            type="button"
            onClick={() => setShowCsv((v) => !v)}
            className="font-mono text-[11px] text-accent-soft hover:underline"
          >
            {showCsv ? '隐藏上架 CSV 预览' : '查看上架 CSV 预览'}
          </button>
        </div>

        <div className="space-y-2">
          {SAMPLE_SKUS.map((sku) => {
            const st = getStatus(sku);
            const isStage2 = sku.stage.startsWith('Stage 2');
            return (
              <div
                key={sku.skuId}
                className="rounded-lg border border-ink-800 bg-ink-950/70 p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {/* 色块模拟合成手办视觉特征 */}
                  <span
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-white/15"
                    style={{ background: sku.swatchBg }}
                    title="合成视觉主色特征"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ background: sku.swatchAccent }}
                    />
                  </span>
                  <span className="font-mono text-xs text-slate-400">{sku.skuId}</span>
                  <span className="text-xs font-medium text-slate-200">{sku.skuName}</span>
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] ${
                      isStage2
                        ? 'border-violet-500/40 bg-violet-500/10 text-violet-300'
                        : 'border-sky-500/40 bg-sky-500/10 text-sky-300'
                    }`}
                  >
                    {sku.stage}
                  </span>
                  <span className="ml-auto font-mono text-xs text-slate-300">
                    置信度{' '}
                    <b className={sku.confidence >= threshold ? 'text-emerald-300' : 'text-amber-300'}>
                      {sku.confidence.toFixed(2)}
                    </b>
                  </span>
                </div>

                <div className="mt-2 grid gap-1.5 text-[11px] text-slate-400 sm:grid-cols-2">
                  <p className="truncate font-mono">
                    <span className="text-slate-600">成品图 </span>
                    {sku.imgPath}
                  </p>
                  <p className="truncate font-mono">
                    <span className="text-slate-600">组装片 </span>
                    {sku.vidPath}
                  </p>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-ink-800/70 pt-2 text-[11px]">
                  <span className="font-mono text-slate-500">
                    RGB余弦 {sku.rgbCosine.toFixed(2)} · dHash {sku.dhashScore.toFixed(2)} ·{' '}
                    {sku.ffmpegSpec}
                  </span>

                  {st === 'auto' ? (
                    <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                      auto_approved
                    </span>
                  ) : (
                    <div className="inline-flex overflow-hidden rounded-md border border-ink-800 bg-ink-900">
                      <button
                        type="button"
                        onClick={() => setOverride(sku.skuId, 'approved')}
                        className={`px-2 py-0.5 text-[11px] transition-colors ${
                          st === 'approved'
                            ? 'bg-emerald-500/20 text-emerald-200'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        人工确认
                      </button>
                      <button
                        type="button"
                        onClick={() => setOverride(sku.skuId, 'reassign')}
                        className={`border-l border-ink-800 px-2 py-0.5 text-[11px] transition-colors ${
                          st === 'reassign'
                            ? 'bg-red-500/20 text-red-200'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        标记重配
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {showCsv && (
          <pre className="max-h-56 overflow-auto rounded-lg border border-ink-800 bg-ink-950 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
            {csvContent}
          </pre>
        )}
      </div>

      {/* 底部风控说明与 CSV 导出 */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink-800 bg-ink-950/90 px-3.5 py-2.5">
        <p className="font-mono text-[11px] text-slate-400">
          风控字段：<span className="text-slate-200">social_publish_mode=manual_only_risk_control</span>
        </p>
        <button
          type="button"
          onClick={handleCopyCsv}
          className="rounded-md border border-ink-700 bg-ink-900 px-3 py-1 font-mono text-[11px] text-slate-300 transition-colors hover:border-accent/50 hover:text-accent-soft"
        >
          {copied ? '✓ 已复制上架 CSV 清单' : '复制上架 CSV 清单'}
        </button>
      </div>
    </div>
  );
}
