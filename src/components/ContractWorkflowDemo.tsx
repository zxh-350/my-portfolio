import { useMemo, useState } from 'react';

type DocCategory = '合同' | '合同审批' | '信用中国' | '附件';
type Severity = 'HIGH' | 'MEDIUM';
type ReviewDecision = 'pending' | 'confirmed' | 'waived';

interface RawFileItem {
  originalName: string;
  pages: number;
  extractMode: 'pypdf 文本层' | '关键页 OCR 兜底';
  category: DocCategory;
  renamedTo: string;
  excerpt: string;
  extractedFields: Record<string, string | boolean | null>;
}

interface AnomalyItem {
  id: string;
  ruleCode: string;
  type: string;
  severity: Severity;
  targetFile: string;
  reason: string;
}

interface ContractBundle {
  id: string;
  label: string;
  badge: string;
  badgeTone: 'ok' | 'warn' | 'bad';
  zipName: string;
  counterparty: string;
  contractNo: string;
  summary: string;
  files: RawFileItem[];
  anomalies: AnomalyItem[];
}

const BUNDLES: ContractBundle[] = [
  {
    id: 'compliant',
    label: '样例 A · 完整合规包',
    badge: '0 异常',
    badgeTone: 'ok',
    zipName: '2026-Q3-星辰科技-技术服务合同包.zip',
    counterparty: '星辰科技有限公司',
    contractNo: 'HT-2026-0814',
    summary: '四类归档材料齐全，签章、签署日期与审批金额全部一致。',
    files: [
      {
        originalName: 'scan_01_主协议.pdf',
        pages: 8,
        extractMode: 'pypdf 文本层',
        category: '合同',
        renamedTo: '01_合同_HT-2026-0814_星辰科技有限公司.pdf',
        excerpt:
          '合同编号：HT-2026-0814｜乙方：星辰科技有限公司｜合同总金额：人民币 260,000.00 元｜签署日期：2026年08月14日｜末页检测：甲乙双方公章与授权代表签字完整。',
        extractedFields: {
          contract_no: 'HT-2026-0814',
          counterparty: '星辰科技有限公司',
          amount_cny: '260000.00',
          sign_date: '2026-08-14',
          has_signature_seal: true,
        },
      },
      {
        originalName: 'oa_export_8842.pdf',
        pages: 2,
        extractMode: 'pypdf 文本层',
        category: '合同审批',
        renamedTo: '02_合同审批_HT-2026-0814_星辰科技有限公司.pdf',
        excerpt:
          '审批单号：OA-20260812-09｜关联项目：数据接口服务采购｜审批金额：260,000.00 元｜法务与财务节点：已通过。',
        extractedFields: {
          approval_no: 'OA-20260812-09',
          approved_amount_cny: '260000.00',
          approval_status: 'APPROVED',
        },
      },
      {
        originalName: 'credit_report.pdf',
        pages: 3,
        extractMode: 'pypdf 文本层',
        category: '信用中国',
        renamedTo: '03_信用中国_HT-2026-0814_星辰科技有限公司.pdf',
        excerpt:
          '查询对象：星辰科技有限公司｜查询日期：2026-08-11｜严重失信主体名单：0 条｜行政处罚记录：无。',
        extractedFields: {
          query_entity: '星辰科技有限公司',
          query_date: '2026-08-11',
          blacklist_hits: '0',
        },
      },
      {
        originalName: 'tech_spec_v2.pdf',
        pages: 5,
        extractMode: 'pypdf 文本层',
        category: '附件',
        renamedTo: '04_附件_HT-2026-0814_星辰科技有限公司.pdf',
        excerpt:
          '附件一：技术验收标准与 SLA 指标清单｜对应主合同 HT-2026-0814。',
        extractedFields: {
          attachment_title: '技术验收标准与 SLA 指标清单',
          linked_contract_no: 'HT-2026-0814',
        },
      },
    ],
    anomalies: [],
  },
  {
    id: 'missing',
    label: '样例 B · 缺签章与缺件',
    badge: '3 项异常',
    badgeTone: 'bad',
    zipName: '2026-Q3-华远供应链-框架协议包.zip',
    counterparty: '华远供应链有限公司',
    contractNo: 'HT-2026-0903',
    summary: '命中缺少附件、合同末页未检出签章、签署日期表述模糊三类规则异常。',
    files: [
      {
        originalName: 'framework_draft_final.pdf',
        pages: 10,
        extractMode: '关键页 OCR 兜底',
        category: '合同',
        renamedTo: '01_合同_HT-2026-0903_华远供应链有限公司.pdf',
        excerpt:
          '合同编号：HT-2026-0903｜乙方：华远供应链有限公司｜合同金额：185,000.00 元｜签署日期：2026年09月（未填写具体日）｜末页检测：乙方签章栏空白，正文提及“详见附件一报价清单”。',
        extractedFields: {
          contract_no: 'HT-2026-0903',
          counterparty: '华远供应链有限公司',
          amount_cny: '185000.00',
          sign_date: '2026-09（模糊）',
          has_signature_seal: false,
          mentions_attachment: true,
        },
      },
      {
        originalName: 'approve_sheet.pdf',
        pages: 1,
        extractMode: 'pypdf 文本层',
        category: '合同审批',
        renamedTo: '02_合同审批_HT-2026-0903_华远供应链有限公司.pdf',
        excerpt:
          '审批单号：OA-20260901-14｜审批金额：185,000.00 元｜状态：已审批。',
        extractedFields: {
          approval_no: 'OA-20260901-14',
          approved_amount_cny: '185000.00',
          approval_status: 'APPROVED',
        },
      },
      {
        originalName: 'xy_china_huayuan.pdf',
        pages: 2,
        extractMode: 'pypdf 文本层',
        category: '信用中国',
        renamedTo: '03_信用中国_HT-2026-0903_华远供应链有限公司.pdf',
        excerpt:
          '查询对象：华远供应链有限公司｜查询日期：2026-08-30｜严重失信记录：0 条。',
        extractedFields: {
          query_entity: '华远供应链有限公司',
          query_date: '2026-08-30',
          blacklist_hits: '0',
        },
      },
    ],
    anomalies: [
      {
        id: 'ANM-01',
        ruleCode: 'RULE_MISSING_SIGNATURE',
        type: '缺签章 / 签字',
        severity: 'HIGH',
        targetFile: 'framework_draft_final.pdf（第 10 页）',
        reason: '合同末页签章字段 has_signature_seal=false，检测到乙方盖章区为空白。',
      },
      {
        id: 'ANM-02',
        ruleCode: 'RULE_DATE_AMBIGUOUS',
        type: '签署日期模糊',
        severity: 'MEDIUM',
        targetFile: 'framework_draft_final.pdf（第 10 页）',
        reason: '签署日期仅提取到「2026年09月」，缺少具体日字段，无法确定生效日。',
      },
      {
        id: 'ANM-03',
        ruleCode: 'RULE_MISSING_ATTACHMENT',
        type: '缺少附件材料',
        severity: 'HIGH',
        targetFile: '归档压缩包根目录',
        reason: '合同正文明确引用「附件一报价清单」，但归档包内未检测到「附件」类文件。',
      },
    ],
  },
  {
    id: 'mismatch',
    label: '样例 C · 审批金额冲突',
    badge: '1 项高危异常',
    badgeTone: 'warn',
    zipName: '2026-Q3-明德设备-维保合同包.zip',
    counterparty: '明德设备有限公司',
    contractNo: 'HT-2026-0918',
    summary: '四类材料齐全，但合同正文总金额与内部审批表金额相差 ¥60,000。',
    files: [
      {
        originalName: 'maint_contract_signed.pdf',
        pages: 6,
        extractMode: 'pypdf 文本层',
        category: '合同',
        renamedTo: '01_合同_HT-2026-0918_明德设备有限公司.pdf',
        excerpt:
          '合同编号：HT-2026-0918｜乙方：明德设备有限公司｜合同总金额：人民币 480,000.00 元｜签署日期：2026年09月18日｜末页签章完整。',
        extractedFields: {
          contract_no: 'HT-2026-0918',
          counterparty: '明德设备有限公司',
          amount_cny: '480000.00',
          sign_date: '2026-09-18',
          has_signature_seal: true,
        },
      },
      {
        originalName: 'oa_approval_0915.pdf',
        pages: 2,
        extractMode: 'pypdf 文本层',
        category: '合同审批',
        renamedTo: '02_合同审批_HT-2026-0918_明德设备有限公司.pdf',
        excerpt:
          '审批单号：OA-20260915-03｜申请事项：年度设备维保｜批准金额上限：420,000.00 元｜状态：已审批。',
        extractedFields: {
          approval_no: 'OA-20260915-03',
          approved_amount_cny: '420000.00',
          approval_status: 'APPROVED',
        },
      },
      {
        originalName: 'credit_mingde.pdf',
        pages: 2,
        extractMode: 'pypdf 文本层',
        category: '信用中国',
        renamedTo: '03_信用中国_HT-2026-0918_明德设备有限公司.pdf',
        excerpt:
          '查询对象：明德设备有限公司｜查询日期：2026-09-14｜失信记录：无。',
        extractedFields: {
          query_entity: '明德设备有限公司',
          query_date: '2026-09-14',
          blacklist_hits: '0',
        },
      },
      {
        originalName: 'device_list_annex.pdf',
        pages: 4,
        extractMode: 'pypdf 文本层',
        category: '附件',
        renamedTo: '04_附件_HT-2026-0918_明德设备有限公司.pdf',
        excerpt:
          '附件：纳入维保范围的 12 台设备清单与巡检周期表。',
        extractedFields: {
          attachment_title: '维保设备清单与巡检周期表',
          linked_contract_no: 'HT-2026-0918',
        },
      },
    ],
    anomalies: [
      {
        id: 'ANM-04',
        ruleCode: 'RULE_APPROVAL_AMOUNT_MISMATCH',
        type: '合同与审批金额不一致',
        severity: 'HIGH',
        targetFile: 'maint_contract_signed.pdf ↔ oa_approval_0915.pdf',
        reason: '合同正文金额（¥480,000.00）超出审批单批准金额（¥420,000.00），差额 ¥60,000.00，需人工核查是否遗漏补充审批单。',
      },
    ],
  },
];

const PIPELINE_STEPS = [
  { id: 1, label: 'ZIP 安全解压', detail: '校验 Zip Slip 路径穿越，隔离临时目录' },
  { id: 2, label: '文本/关键页提取', detail: 'pypdf 优先提取，扫描件触发 OCR 兜底' },
  { id: 3, label: 'DeepSeek 分类抽取', detail: '本地 Ollama JSON Schema 约束输出' },
  { id: 4, label: '确定性规则预检', detail: '校验四类完整性与四类高频异常' },
];

const CATEGORY_STYLE: Record<DocCategory, string> = {
  合同: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  合同审批: 'border-violet-500/40 bg-violet-500/10 text-violet-300',
  信用中国: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  附件: 'border-slate-600/60 bg-slate-700/20 text-slate-300',
};

export default function ContractWorkflowDemo() {
  const [bundleId, setBundleId] = useState<string>(BUNDLES[1].id);
  const [selectedFileIdx, setSelectedFileIdx] = useState<number>(0);
  const [completedStep, setCompletedStep] = useState<number>(4);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [showJson, setShowJson] = useState<boolean>(false);
  const [decisions, setDecisions] = useState<Record<string, ReviewDecision>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState<boolean>(false);

  const bundle = useMemo(
    () => BUNDLES.find((b) => b.id === bundleId) ?? BUNDLES[0],
    [bundleId],
  );

  const handleSelectBundle = (id: string) => {
    setBundleId(id);
    setSelectedFileIdx(0);
    setCompletedStep(0);
    setIsRunning(false);
    setCopied(false);
  };

  const handleRunPipeline = () => {
    if (isRunning) return;
    setIsRunning(true);
    setCompletedStep(1);
    setCopied(false);

    window.setTimeout(() => setCompletedStep(2), 260);
    window.setTimeout(() => setCompletedStep(3), 560);
    window.setTimeout(() => {
      setCompletedStep(4);
      setIsRunning(false);
    }, 880);
  };

  const getDecision = (anomalyId: string): ReviewDecision =>
    decisions[anomalyId] ?? 'pending';

  const setDecision = (anomalyId: string, d: ReviewDecision) => {
    setDecisions((prev) => ({ ...prev, [anomalyId]: d }));
    setCopied(false);
  };

  const setNote = (anomalyId: string, val: string) => {
    setNotes((prev) => ({ ...prev, [anomalyId]: val }));
  };

  const reviewSummary = useMemo(() => {
    if (completedStep < 4) return '等待运行预检流水线';
    if (bundle.anomalies.length === 0) return '自动预检通过（0 异常，可直接归档）';
    const pendingCount = bundle.anomalies.filter(
      (a) => getDecision(a.id) === 'pending',
    ).length;
    const confirmedCount = bundle.anomalies.filter(
      (a) => getDecision(a.id) === 'confirmed',
    ).length;
    if (pendingCount > 0) {
      return `检出 ${bundle.anomalies.length} 项异常，尚有 ${pendingCount} 项待人工复核`;
    }
    if (confirmedCount > 0) {
      return `复核完成：${confirmedCount} 项确认退回补件，不建议直接归档`;
    }
    return '复核完成：全部异常已人工放行，可带备注归档';
  }, [bundle, completedStep, decisions]);

  const jsonPayload = useMemo(() => {
    return JSON.stringify(
      {
        bundle: bundle.zipName,
        contract_no: bundle.contractNo,
        counterparty: bundle.counterparty,
        classifier: 'ollama/deepseek-r1:local (schema-constrained)',
        documents: bundle.files.map((f) => ({
          original_name: f.originalName,
          category: f.category,
          renamed_to: f.renamedTo,
          extract_mode: f.extractMode,
          fields: f.extractedFields,
        })),
        anomalies: bundle.anomalies.map((a) => ({
          rule_code: a.ruleCode,
          severity: a.severity,
          target: a.targetFile,
          reason: a.reason,
          human_review: getDecision(a.id),
          reviewer_note: notes[a.id] ?? '',
        })),
      },
      null,
      2,
    );
  }, [bundle, decisions, notes]);

  const markdownReport = useMemo(() => {
    const lines = [
      `# 合同档案预检与复核报告（脱敏样例）`,
      `- 档案包：${bundle.zipName}`,
      `- 合同编号：${bundle.contractNo}｜相对方：${bundle.counterparty}`,
      `- 预检结论：${reviewSummary}`,
      ``,
      `## 1. 归档重命名清单`,
      ...bundle.files.map(
        (f) => `- [${f.category}] \`${f.originalName}\` → \`${f.renamedTo}\`（${f.extractMode}）`,
      ),
      ``,
      `## 2. 合规异常与人工复核记录`,
    ];
    if (bundle.anomalies.length === 0) {
      lines.push(`- 无异常命中。`);
    } else {
      const labelMap: Record<ReviewDecision, string> = {
        pending: '待复核',
        confirmed: '确认异常（退回补件）',
        waived: '人工放行',
      };
      for (const a of bundle.anomalies) {
        const noteText = notes[a.id]?.trim() ? `｜备注：${notes[a.id].trim()}` : '';
        lines.push(
          `- [${a.severity}] ${a.type}（\`${a.ruleCode}\`）@ ${a.targetFile}：${a.reason} → **${labelMap[getDecision(a.id)]}**${noteText}`,
        );
      }
    }
    return lines.join('\n');
  }, [bundle, reviewSummary, decisions, notes]);

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdownReport);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const activeFile = bundle.files[selectedFileIdx] ?? bundle.files[0];

  return (
    <div className="rounded-xl border border-ink-800 bg-ink-900/50 p-4 sm:p-5">
      {/* 顶部样例选择 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-300">选择脱敏合成合同包</p>
        <span className="font-mono text-[11px] text-slate-500">
          纯前端模拟 · 零后端请求
        </span>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {BUNDLES.map((item) => {
          const active = item.id === bundle.id;
          const badgeCls =
            item.badgeTone === 'ok'
              ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30'
              : item.badgeTone === 'warn'
                ? 'text-amber-300 bg-amber-500/10 border-amber-500/30'
                : 'text-red-300 bg-red-500/10 border-red-500/30';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectBundle(item.id)}
              className={`rounded-lg border p-3 text-left transition-colors ${
                active
                  ? 'border-accent/60 bg-accent/10'
                  : 'border-ink-800 bg-ink-950/70 hover:border-ink-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-200">{item.label}</span>
                <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${badgeCls}`}>
                  {item.badge}
                </span>
              </div>
              <p className="mt-1.5 truncate font-mono text-[11px] text-slate-500">
                {item.zipName}
              </p>
            </button>
          );
        })}
      </div>

      {/* 输入包文件预览 + 运行按钮 */}
      <div className="mt-4 rounded-lg border border-ink-800 bg-ink-950/80 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs text-slate-300">
              包内原始文件（{bundle.files.length} 份）
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">{bundle.summary}</p>
          </div>
          <button
            type="button"
            onClick={handleRunPipeline}
            disabled={isRunning}
            className="rounded-lg border border-accent/60 bg-accent/15 px-3.5 py-1.5 text-xs font-medium text-accent-soft transition-colors hover:bg-accent/25 disabled:opacity-50"
          >
            {isRunning ? '流水线运行中…' : completedStep === 4 ? '重新运行预检' : '▶ 运行预检流水线'}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {bundle.files.map((f, idx) => (
            <button
              key={f.originalName}
              type="button"
              onClick={() => setSelectedFileIdx(idx)}
              className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors ${
                idx === selectedFileIdx
                  ? 'border-accent/50 bg-ink-800 text-slate-100'
                  : 'border-ink-800 bg-ink-900/60 text-slate-400 hover:text-slate-200'
              }`}
            >
              {f.originalName} ({f.pages}p)
            </button>
          ))}
        </div>

        {activeFile && (
          <div className="mt-2.5 rounded-md border border-ink-800/80 bg-ink-900/60 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="font-mono">文本摘录：{activeFile.originalName}</span>
              <span>提取方式：{activeFile.extractMode}</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              {activeFile.excerpt}
            </p>
          </div>
        )}
      </div>

      {/* 4 阶段流水线状态 */}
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

      {/* 预检输出结果 */}
      {completedStep === 4 ? (
        <div className="mt-5 space-y-4">
          {/* 1. 分类与规范重命名 */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-200">
                1. 自动归档与重命名结果
              </h3>
              <button
                type="button"
                onClick={() => setShowJson((v) => !v)}
                className="font-mono text-[11px] text-accent-soft hover:underline"
              >
                {showJson ? '隐藏结构化 JSON' : '查看结构化 JSON 输出'}
              </button>
            </div>

            <div className="mt-2 overflow-x-auto rounded-lg border border-ink-800">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-ink-800 bg-ink-950/90 text-[11px] text-slate-500">
                    <th className="px-3 py-2 font-normal">原文件名</th>
                    <th className="px-3 py-2 font-normal">归档分类</th>
                    <th className="px-3 py-2 font-normal">规范重命名</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-800/70 bg-ink-950/40">
                  {bundle.files.map((f) => (
                    <tr key={f.originalName}>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-400">
                        {f.originalName}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[11px] ${CATEGORY_STYLE[f.category]}`}
                        >
                          {f.category}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-200">
                        {f.renamedTo}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {showJson && (
              <pre className="mt-2.5 max-h-64 overflow-auto rounded-lg border border-ink-800 bg-ink-950 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
                {jsonPayload}
              </pre>
            )}
          </div>

          {/* 2. Human-in-the-Loop 异常定位与人工复核 */}
          <div>
            <h3 className="text-xs font-semibold text-slate-200">
              2. 合规规则预检与人工复核（Human-in-the-Loop）
            </h3>

            {bundle.anomalies.length === 0 ? (
              <div className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs text-emerald-200">
                4 类归档文件齐全，签章、签署日期与审批金额校验全部通过，无需人工介入。
              </div>
            ) : (
              <div className="mt-2 space-y-2.5">
                {bundle.anomalies.map((anm) => {
                  const decision = getDecision(anm.id);
                  const sevCls =
                    anm.severity === 'HIGH'
                      ? 'border-red-500/40 bg-red-500/10 text-red-300'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-300';
                  return (
                    <div
                      key={anm.id}
                      className="rounded-lg border border-ink-800 bg-ink-950/70 p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${sevCls}`}>
                          {anm.severity}
                        </span>
                        <span className="text-xs font-medium text-slate-200">{anm.type}</span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {anm.ruleCode}
                        </span>
                        <span className="ml-auto font-mono text-[11px] text-slate-500">
                          {anm.targetFile}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                        {anm.reason}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <div className="inline-flex overflow-hidden rounded-md border border-ink-800 bg-ink-900">
                          {(
                            [
                              ['pending', '待复核'],
                              ['confirmed', '确认异常'],
                              ['waived', '人工放行'],
                            ] as const
                          ).map(([val, label]) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => setDecision(anm.id, val)}
                              className={`px-2.5 py-1 text-[11px] transition-colors ${
                                decision === val
                                  ? val === 'confirmed'
                                    ? 'bg-red-500/20 text-red-200'
                                    : val === 'waived'
                                      ? 'bg-emerald-500/20 text-emerald-200'
                                      : 'bg-ink-800 text-slate-100'
                                  : 'text-slate-500 hover:text-slate-300'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={notes[anm.id] ?? ''}
                          onChange={(e) => setNote(anm.id, e.target.value)}
                          placeholder="可选：填写人工复核备注（将写入报告）"
                          className="min-w-[200px] flex-1 rounded-md border border-ink-800 bg-ink-900 px-2.5 py-1 text-xs text-slate-200 placeholder:text-slate-600 focus:border-accent/50 focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. 实时结论与报告复制 */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink-800 bg-ink-950/90 px-3.5 py-2.5">
            <div className="text-xs">
              <span className="text-slate-500">当前结论：</span>
              <span className="font-medium text-slate-200">{reviewSummary}</span>
            </div>
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="rounded-md border border-ink-700 bg-ink-900 px-3 py-1 font-mono text-[11px] text-slate-300 transition-colors hover:border-accent/50 hover:text-accent-soft"
            >
              {copied ? '✓ 已复制 Markdown 报告' : '复制 Markdown 复核报告'}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-lg border border-dashed border-ink-800 bg-ink-950/50 p-4 text-center text-xs text-slate-500">
          点击上方「▶ 运行预检流水线」查看当前合同包的归档重命名、异常定位与人工复核面板。
        </div>
      )}
    </div>
  );
}
