import { useEffect, useMemo, useState } from 'react';
import { Archive, BookOpen, Copy, Download, FolderOpen, RotateCcw, Save, ScrollText, Trash2, Upload } from 'lucide-react';
import Modal from './Modal';
import { useGameStore } from '../../store/useGameStore';
import {
  deleteArchiveLife,
  downloadTextFile,
  listArchiveLives,
  listManualSlotEnvelopes,
  readAutoBackup,
  type ArchiveLife,
  type ManualSlotEnvelope,
} from '../../utils/saveSystem';
import { getGenderMeta, type SimEventRecord } from '../../types';
import { ATTRIBUTE_META } from '../../engine/attributes';
import { buildFatePostFull, buildFatePostLink, encodeFatePost } from '../../utils/fatePost';
import { lifeChronicle } from '../../engine/narrative';

type TabKey = 'lives' | 'slots' | 'transfer';

function fmtTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

function ageLabel(rec: { age: number; endedByChoice?: boolean }): string {
  return rec.endedByChoice ? `收于 ${rec.age} 岁` : `终年 ${rec.age} 岁`;
}

export default function ArchiveModal() {
  const open = useGameStore((s) => s.activeModal) === 'archive';
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const archiveTick = useGameStore((s) => s.archiveTick);
  const slotsRevision = useGameStore((s) => s.slotsRevision);
  const replayPresetStart = useGameStore((s) => s.replayPresetStart);
  const saveToManualSlot = useGameStore((s) => s.saveToManualSlot);
  const loadFromManualSlot = useGameStore((s) => s.loadFromManualSlot);
  const deleteManualSlotAction = useGameStore((s) => s.deleteManualSlotAction);
  const loadAutoBackupAction = useGameStore((s) => s.loadAutoBackupAction);
  const exportFullSaveText = useGameStore((s) => s.exportFullSaveText);
  const exportRecoveryCodeText = useGameStore((s) => s.exportRecoveryCodeText);
  const importSaveText = useGameStore((s) => s.importSaveText);
  const showToast = useGameStore((s) => s.showToast);
  const readingDetail = useGameStore((s) => s.readingDetail);
  const toggleReadingDetail = useGameStore((s) => s.toggleReadingDetail);

  const [tab, setTab] = useState<TabKey>('lives');
  const [lives, setLives] = useState<ArchiveLife[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<'timeline' | 'novel' | 'chronicle'>('timeline');
  const [expandedOrders, setExpandedOrders] = useState<Record<number, boolean>>({});
  const [novelLimit, setNovelLimit] = useState(160);
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null);

  const [slotNames, setSlotNames] = useState<Record<number, string>>({ 1: '', 2: '', 3: '' });
  const [confirmDelSlot, setConfirmDelSlot] = useState<number | null>(null);

  const shareArchiveLife = async (life: ArchiveLife) => {
    const snap = life.originSnapshot;
    const zeroBonus = { looks: 0, intelligence: 0, constitution: 0, family: 0, luck: 0, insight: 0 };
    const bonus = snap?.bonus ?? zeroBonus;
    const bless = (snap?.extraFlags ?? []).includes('box_immortal_blessing');
    const isCult = life.worldTag.includes('入道') || life.worldTag.includes('修仙');
    const post = buildFatePostFull(life.seed, snap?.innateSalt ?? life.innateSalt, bonus, life.talentIds, bless, snap?.world ?? 'mortal', {
      evaluation: life.evaluation,
      title: life.title,
      age: life.age,
      endedByChoice: life.endedByChoice,
      realm: life.realmLabel,
      score: life.score ?? 0,
      isCult,
      epitaph: life.epitaph.replace(/\s+/g, ' ').slice(0, 60),
    });
    const link = buildFatePostLink(post);
    const text = `【命途回响：月光宝盒 · 故世命帖】\n我这一世获评「${life.evaluation}」《${life.title}》（${life.age} 岁），寄出当年的原样开局——接帖即可完整继承我的三枚天赋、六维与仙缘加持起点（不带提示，全凭你破局）：\n命帖口令：${encodeFatePost(post)}\n点链接接帖：${link}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('这一世的命帖已复制，好友接帖即可继承当年的天赋与六维', 'gold');
    } catch {
      showToast('浏览器限制了自动复制，可打开分享链接手动复制', 'violet');
    }
  };

  const [importText, setImportText] = useState('');
  const [transferMsg, setTransferMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open || tab !== 'lives') return;
    let alive = true;
    void listArchiveLives().then((list) => {
      if (!alive) return;
      setLives(list);
      setSelectedId((prev) => (prev && list.some((l) => l.id === prev) ? prev : (list[0]?.id ?? null)));
    });
    return () => {
      alive = false;
    };
  }, [open, tab, archiveTick]);

  const selected = useMemo(() => lives.find((l) => l.id === selectedId) ?? lives[0] ?? null, [lives, selectedId]);

  const slotEnvelopes: (ManualSlotEnvelope | null)[] = useMemo(() => {
    void slotsRevision;
    return open ? listManualSlotEnvelopes() : [null, null, null];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, slotsRevision]);

  const autoBackup = useMemo(() => {
    void slotsRevision;
    return open ? readAutoBackup() : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, slotsRevision]);

  const copyText = async (text: string, okMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(okMsg, 'gold');
      setTransferMsg({ ok: true, text: okMsg });
    } catch {
      setImportText(text);
      setTransferMsg({ ok: true, text: '浏览器限制自动复制，已将内容放入下方文本框，请全选复制' });
    }
  };

  const renderRecordCard = (r: SimEventRecord) => {
    const openCard = Boolean(expandedOrders[r.order]);
    const effEntries = Object.entries(r.effects ?? {}).filter(([, v]) => typeof v === 'number' && v !== 0);
    return (
      <div key={`${r.order}-${r.eventId}`} className="rounded-xl border border-white/[0.06] bg-slate-950/45 p-3">
        <button
          type="button"
          onClick={() => setExpandedOrders((prev) => ({ ...prev, [r.order]: !prev[r.order] }))}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="w-11 shrink-0 font-mono text-xs text-gold-light">{r.age}岁</span>
            <span className="truncate font-serif text-sm font-medium text-slate-100">{r.title}</span>
            {r.died && <span className="shrink-0 rounded bg-crimsonViolet/20 px-1.5 py-0.5 text-[10px] text-rose-300">终结</span>}
          </div>
          <span className="shrink-0 text-xs text-slate-400">{openCard ? '收起' : '展开'}</span>
        </button>
        {r.chosenOption && <p className="mt-1.5 pl-[54px] text-xs text-gold-light/80">择：{r.chosenOption}</p>}
        {openCard && (
          <div className="mt-2.5 space-y-2 border-t border-white/[0.05] pt-2.5">
            <p className="reading-body text-sm text-slate-200">{r.text}</p>
            {r.outcomeText && <p className="reading-body text-sm text-slate-300">▸ {r.outcomeText}</p>}
            {r.deathText && <p className="reading-body text-sm text-amber-200/90">✦ {r.deathText}</p>}
            {r.waiverText && <p className="text-xs text-spirit">护命：{r.waiverText}</p>}
            {effEntries.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {effEntries.map(([k, v]) => (
                  <span
                    key={k}
                    className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${(v ?? 0) > 0 ? 'bg-spirit/10 text-spirit' : 'bg-rose-500/10 text-rose-300'}`}
                  >
                    {(ATTRIBUTE_META as Record<string, { label: string }>)[k]?.label ?? k} {(v ?? 0) > 0 ? '+' : ''}
                    {v}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <Modal
      open={open}
      onClose={() => setActiveModal(null)}
      title="人生卷宗与存档"
      subtitle="全部保存在本机浏览器 · 不上传云端 · 导出文件可随时迁移"
      maxWidth="max-w-5xl"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'lives', label: '人生卷宗（历史回溯）', icon: BookOpen },
              { id: 'slots', label: '本地存档槽（3 槽 + 备份）', icon: Save },
              { id: 'transfer', label: '导入 / 导出（防丢失）', icon: FolderOpen },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition sm:text-sm ${
                  active
                    ? 'border-gold/45 bg-gold/12 text-gold-light'
                    : 'border-slate-700/70 bg-slate-900/50 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={toggleReadingDetail}
          className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${readingDetail === 'full' ? 'border-gold/40 bg-gold/15 text-gold-light' : 'border-slate-700 text-slate-300 hover:text-white'}`}
          title="切换简洁/详尽阅读（不影响游戏与分享卡）"
        >
          {readingDetail === 'full' ? '详' : '简'}
        </button>
      </div>

      <div>
        {tab === 'lives' && (
          <div>
            {lives.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.06] bg-slate-950/40 px-6 py-12 text-center">
                <ScrollText className="mx-auto h-8 w-8 text-gold/60" />
                <p className="mt-3 font-serif text-base text-slate-200">卷宗库还在等你的第一世落定</p>
                <p className="detail-note mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-400">
                  每完成一次人生结算（或主动收笔），这一世的时间轴、当时的场景、你的选择与结果都会自动收进这本本地卷宗，随时可以回来逐条复盘或连续阅读。
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[290px_minmax(0,1fr)]">
                {/* 移动端下拉选择器 */}
                <div className="lg:hidden">
                  <select
                    value={selected?.id ?? ''}
                    onChange={(e) => {
                      setSelectedId(e.target.value);
                      setExpandedOrders({});
                      setNovelLimit(160);
                    }}
                    className="w-full rounded-xl border border-gold/25 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 [color-scheme:dark]"
                  >
                    {lives.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.evaluation}《{l.title}》 · {ageLabel(l)}（#{l.seed}）
                      </option>
                    ))}
                  </select>
                </div>

                {/* 桌面端卷宗目录 */}
                <div className="hidden max-h-[62vh] space-y-2 overflow-y-auto pr-1 lg:block">
                  {lives.map((l) => {
                    const active = selected?.id === l.id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(l.id);
                          setExpandedOrders({});
                          setConfirmDelId(null);
                          setNovelLimit(160);
                        }}
                        className={`w-full rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-gold/45 bg-gold/[0.08]'
                            : 'border-white/[0.06] bg-slate-950/40 hover:border-gold/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-serif text-sm font-semibold text-gold-light">{l.evaluation}</span>
                          <span className="text-[11px] text-slate-400">{ageLabel(l)}</span>
                        </div>
                        <p className="mt-1 truncate font-serif text-sm text-slate-100">《{l.title}》</p>
                        <p className="mt-1 truncate text-[11px] text-slate-400">
                          {getGenderMeta(l.gender).short}命 · {l.genreLabel} · #{l.seed}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* 右侧：选中卷的完整生平 */}
                {selected && (
                  <div className="min-w-0 rounded-2xl border border-gold/15 bg-slate-950/35 p-3.5 sm:p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                          <span className="rounded-md border border-gold/30 bg-gold/10 px-2 py-0.5 font-serif text-sm font-bold text-gold-light">
                            {selected.evaluation}
                          </span>
                          <span className="font-serif text-lg font-semibold text-slate-50">《{selected.title}》</span>
                          <span>{getGenderMeta(selected.gender).label}</span>
                          <span>· {ageLabel(selected)}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          {selected.genreLabel} · 命签 #{selected.seed} · 收录 {selected.recordCount} 段际遇 · 归于 {fmtTime(selected.savedAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => replayPresetStart(selected.seed, selected.talentIds, selected.innateSalt, selected.originSnapshot)}
                          className="btn-gold rounded-xl px-3 py-2 text-xs font-semibold"
                          title="严格以这一世出生时的命签、天赋、自由点与仙缘加持重活一次"
                        >
                          以此命帖重活
                        </button>
                        <button
                          type="button"
                          onClick={() => void shareArchiveLife(selected)}
                          className="flex items-center gap-1 rounded-xl border border-spirit/35 bg-spirit/10 px-3 py-2 text-xs text-spirit transition hover:bg-spirit/20"
                          title="把这一世的原始开局（天赋、自由点、仙缘加持）封装成命帖发给好友"
                        >
                          <Copy className="h-3 w-3" />
                          寄出此世命帖
                        </button>
                        {confirmDelId === selected.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              void deleteArchiveLife(selected.id).then(() => {
                                setConfirmDelId(null);
                                return listArchiveLives().then((list) => {
                                  setLives(list);
                                  setSelectedId(list[0]?.id ?? null);
                                });
                              });
                            }}
                            className="rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
                          >
                            确认删除此卷
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelId(selected.id)}
                            className="rounded-xl border border-slate-700 px-2.5 py-2 text-xs text-slate-400 hover:text-rose-300"
                            title="删除这一卷历史记录"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="reading-body mt-3 rounded-xl border-l-2 border-gold/40 bg-gold/[0.03] px-3 py-2.5 text-sm text-slate-200">
                      {selected.epitaph}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 rounded-lg bg-slate-900/80 p-1">
                        <button
                          type="button"
                          onClick={() => setMode('timeline')}
                          className={`rounded-md px-2.5 py-1 text-xs transition ${mode === 'timeline' ? 'bg-gold/15 text-gold-light' : 'text-slate-400'}`}
                        >
                          逐条复盘
                        </button>
                        <button
                          type="button"
                          onClick={() => setMode('novel')}
                          className={`rounded-md px-2.5 py-1 text-xs transition ${mode === 'novel' ? 'bg-gold/15 text-gold-light' : 'text-slate-400'}`}
                        >
                          小说连读
                        </button>
                        <button
                          type="button"
                          onClick={() => setMode('chronicle')}
                          className={`rounded-md px-2.5 py-1 text-xs transition ${mode === 'chronicle' ? 'bg-gold/15 text-gold-light' : 'text-slate-400'}`}
                        >
                          五折长卷
                        </button>
                      </div>
                      {mode === 'timeline' ? (
                        <button
                          type="button"
                          onClick={() => {
                            const allOpen = selected.records.every((r) => expandedOrders[r.order]);
                            const next: Record<number, boolean> = {};
                            if (!allOpen) for (const r of selected.records) next[r.order] = true;
                            setExpandedOrders(next);
                          }}
                          className="text-xs text-gold-light/85 underline decoration-gold/30 underline-offset-4"
                        >
                          {selected.records.every((r) => expandedOrders[r.order]) ? '全部收起' : '展开全部'}
                        </button>
                      ) : mode === 'novel' ? (
                        <span className="text-xs text-slate-400">像读一本传记一样连读这一生</span>
                      ) : (
                        <span className="text-xs text-slate-400">五折分节，回看真正改变命运的路口</span>
                      )}
                    </div>

                    {mode === 'timeline' ? (
                      <div className="mt-3 max-h-[44vh] space-y-2 overflow-y-auto pr-1">
                        {selected.records.slice(0, 80).map(renderRecordCard)}
                        {selected.records.length > 80 && (
                          <p className="pt-2 text-center text-[11px] text-slate-500">仅展示前 80 条，共 {selected.records.length} 条（修仙长卷可切「五折」模式回看）</p>
                        )}
                      </div>
                    ) : mode === 'chronicle' ? (
                      <div className="mt-3 max-h-[44vh] overflow-y-auto rounded-xl border border-white/[0.05] bg-slate-900/35 p-4 sm:p-5">
                        <ol className="space-y-5">
                          {lifeChronicle({ history: selected.records, age: selected.age }).map((ch) => (
                            <li key={ch.index} className="relative border-l border-gold/20 pl-4">
                              <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border border-gold/50 bg-slate-950" />
                              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                                <span className="font-mono text-[11px] tracking-[0.22em] text-gold-light/80">
                                  {ch.numeral} · {ch.rangeLabel}
                                </span>
                                <span className="font-serif text-base font-bold text-slate-100">{ch.title}</span>
                                <span className="text-[11px] text-slate-500">{ch.motto}</span>
                              </div>
                              {ch.points.length === 0 ? (
                                <p className="mt-1.5 text-xs text-slate-500">这一折波澜不惊，日子平平稳稳地过去了。</p>
                              ) : (
                                <div className="mt-2 space-y-2">
                                  {ch.points.map((p, idx) => (
                                    <div key={`${p.age}-${idx}`} className="rounded-lg border border-white/[0.06] bg-slate-950/40 px-3 py-2">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="rounded bg-gold/10 px-1.5 py-0.5 font-mono text-[11px] text-gold-light">{p.age} 岁</span>
                                        <span className={`text-sm ${p.death ? 'text-rose-200' : 'text-slate-100'}`}>{p.title}</span>
                                      </div>
                                      {p.choice && <p className="mt-1 text-xs text-sky-200/85">那年你选了「{p.choice}」</p>}
                                      {readingDetail === 'full' && (
                                        <p className="reading-body mt-1 text-[13px] leading-relaxed text-slate-300">{p.consequence}</p>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </li>
                          ))}
                        </ol>
                        {readingDetail !== 'full' && (
                          <p className="mt-3 text-[11px] text-slate-500">精简模式下只列路口与抉择；切换到详尽阅读模式可看到每个路口的后果。</p>
                        )}
                      </div>
                    ) : (
                      <div className="mt-3 max-h-[44vh] overflow-y-auto rounded-xl border border-white/[0.05] bg-slate-900/35 p-4 sm:p-5">
                        <div className="space-y-4">
                          {selected.records.slice(0, novelLimit).map((r) => (
                            <div key={`novel-${r.order}-${r.eventId}`}>
                              <p className="font-serif text-xs tracking-widest text-gold/85">
                                〔{r.age} 岁 · {r.title}〕{r.chosenOption ? ` 你选择「${r.chosenOption}」。` : ''}
                              </p>
                              <p className="reading-body mt-1 text-[15px] text-slate-100">{r.text}</p>
                              {r.outcomeText && <p className="reading-body mt-1 text-[15px] text-slate-300">{r.outcomeText}</p>}
                              {r.deathText && <p className="reading-body mt-1 text-[15px] text-amber-200/90">{r.deathText}</p>}
                            </div>
                          ))}
                        </div>
                        {novelLimit < selected.records.length && (
                          <button
                            type="button"
                            onClick={() => setNovelLimit((n) => n + 200)}
                            className="mt-5 w-full rounded-xl border border-gold/30 py-2.5 text-xs text-gold-light hover:bg-gold/10"
                          >
                            继续往后读（剩余 {selected.records.length - novelLimit} 段）
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {tab === 'slots' && (
          <div className="space-y-4">
            <p className="detail-note text-xs leading-relaxed text-slate-300">
              你有 3 个独立存档位，可随时把当前命盘/推演/结算进度存进任意一格；之后点「读取」即可回到存档现场。<span className="text-gold-light">每次读档前都会自动备份当前进度</span>，不怕覆盖后找不回来。
            </p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {[1, 2, 3].map((slot) => {
                const env = slotEnvelopes[slot - 1];
                return (
                  <div key={slot} className="flex flex-col rounded-2xl border border-gold/15 bg-slate-950/45 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-sm font-semibold text-gold-light">第 {slot} 号命匣</span>
                      <span className="text-xs text-slate-400">{env ? fmtTime(env.savedAt) : '空槽位'}</span>
                    </div>
                    {env ? (
                      <div className="mt-2.5 space-y-1.5 text-xs text-slate-300">
                        <p className="font-medium text-slate-100">{env.name}</p>
                        <p className="text-spirit">{env.summary}</p>
                        <p className="font-mono text-[11px] text-slate-400">命签 #{env.seed}</p>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-slate-400">这一格还没有存入人生进度。</p>
                    )}
                    <input
                      value={slotNames[slot]}
                      onChange={(e) => setSlotNames((prev) => ({ ...prev, [slot]: e.target.value }))}
                      placeholder={env?.name ?? `给这格起个名字（可选）`}
                      maxLength={24}
                      className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-gold/40 focus:outline-none"
                    />
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => saveToManualSlot(slot, slotNames[slot])}
                        className="rounded-lg border border-gold/35 bg-gold/10 px-2.5 py-1.5 text-xs text-gold-light hover:bg-gold/20"
                      >
                        存入此格
                      </button>
                      <button
                        type="button"
                        disabled={!env}
                        onClick={() => loadFromManualSlot(slot)}
                        className="flex items-center gap-1 rounded-lg border border-spirit/35 bg-spirit/10 px-2.5 py-1.5 text-xs text-spirit hover:bg-spirit/20 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <RotateCcw className="h-3 w-3" />
                        读取
                      </button>
                      {env && (
                        <button
                          type="button"
                          onClick={() => {
                            if (confirmDelSlot === slot) {
                              deleteManualSlotAction(slot);
                              setConfirmDelSlot(null);
                            } else {
                              setConfirmDelSlot(slot);
                            }
                          }}
                          className={`ml-auto rounded-lg px-2 py-1.5 text-xs ${confirmDelSlot === slot ? 'bg-rose-500/20 text-rose-200' : 'text-slate-400 hover:text-rose-300'}`}
                        >
                          {confirmDelSlot === slot ? '确认清空' : '清空'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl border border-spirit/20 bg-spirit/[0.04] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 font-serif text-sm font-semibold text-spirit">
                    <Archive className="h-4 w-4" /> 自动备份槽（防误覆盖保险）
                  </p>
                  <p className="mt-1 text-xs text-slate-300">
                    {autoBackup
                      ? `${fmtTime(autoBackup.savedAt)} · ${autoBackup.reason} · ${autoBackup.slice.sim ? `${autoBackup.slice.sim.age} 岁` : '命盘择签阶段'}`
                      : '目前还没有自动备份。首次读取存档、强制开新局或导入外部文件时会自动生成。'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!autoBackup}
                  onClick={loadAutoBackupAction}
                  className="rounded-xl border border-spirit/40 px-3.5 py-2 text-xs font-medium text-spirit hover:bg-spirit/15 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  恢复这份自动备份
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'transfer' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/[0.07] bg-slate-950/40 p-4">
              <h4 className="font-serif text-sm font-semibold text-gold-light">数据为什么会“找不到”？—— 三种情况说明</h4>
              <ul className="detail-note mt-2 list-inside list-disc space-y-1.5 text-xs leading-relaxed text-slate-300">
                <li>本地存档按<strong>浏览器与网址</strong>各自独立保存：电脑 Chrome、手机 Safari、微信里点开的内置浏览器，它们的本地存储互相不通。</li>
                <li>用微信分享链接后，在微信里点开是另一套存储——回到原浏览器进度当然“还在”，不是丢了。</li>
                <li>清理浏览器缓存、无痕窗口关闭后，本机存储会被清空。重要进度请用下方「导出完整存档文件」备份！</li>
              </ul>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-2xl border border-gold/20 bg-gold/[0.04] p-4">
                <h4 className="font-serif text-sm font-semibold text-gold-light">完整存档文件（最推荐）</h4>
                <p className="detail-note mt-1.5 text-xs leading-relaxed text-slate-300">包含当前人生、因果图鉴与全部 3 个手动存档位，换电脑/换浏览器最完整。</p>
                <button
                  type="button"
                  onClick={() => {
                    const text = exportFullSaveText();
                    downloadTextFile(`命途回响-完整存档-${new Date().toISOString().slice(0, 10)}.json`, text);
                    setTransferMsg({ ok: true, text: '已开始下载 .json 存档文件' });
                  }}
                  className="btn-gold mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold"
                >
                  <Download className="h-3.5 w-3.5" /> 下载 .json 文件
                </button>
                <button
                  type="button"
                  onClick={() => void copyText(exportFullSaveText(), '完整存档 JSON 已复制到剪贴板')}
                  className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl border border-gold/30 py-2 text-xs text-gold-light hover:bg-gold/10"
                >
                  <Copy className="h-3 w-3" /> 或复制完整存档文本
                </button>
              </div>

              <div className="rounded-2xl border border-spirit/25 bg-spirit/[0.04] p-4 md:col-span-2">
                <h4 className="font-serif text-sm font-semibold text-spirit">因果进度恢复码（适合微信里粘贴）</h4>
                <p className="detail-note mt-1.5 text-xs leading-relaxed text-slate-300">
                  编码你的因果点、轮回印记、命格碎片、已解锁天赋与成就图鉴以及命签（不含完整逐条历史），长度较短，复制发到微信“文件传输助手”，换手机/微信内外粘贴就能找回你的跨周目积累。正式站玩法不联网、不传任何服务器。
                </p>
                <button
                  type="button"
                  onClick={() => void copyText(exportRecoveryCodeText(), '因果进度恢复码已复制（EOF1. 开头）')}
                  className="mt-3 flex items-center gap-1.5 rounded-xl border border-spirit/40 bg-spirit/10 px-4 py-2.5 text-xs font-semibold text-spirit hover:bg-spirit/20"
                >
                  <Copy className="h-3.5 w-3.5" /> 复制我的因果恢复码
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.07] bg-slate-950/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-serif text-sm font-semibold text-slate-100">导入恢复存档</h4>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-200 hover:border-gold/40">
                  <Upload className="h-3.5 w-3.5" /> 选择 .json 存档文件
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      void file.text().then((txt) => setImportText(txt));
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={4}
                placeholder="粘贴 EOF1. 开头的因果恢复码、完整存档 JSON 文本，或点击右上角选择导出的 .json 文件……"
                className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-950/80 p-3 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-gold/40 focus:outline-none [color-scheme:dark]"
              />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const res = importSaveText(importText);
                    setTransferMsg({ ok: res.ok, text: res.message });
                    showToast(res.message, res.ok ? 'gold' : 'violet');
                    if (res.ok) setImportText('');
                  }}
                  className="btn-gold rounded-xl px-5 py-2.5 text-xs font-semibold"
                >
                  确认导入（导入前自动备份当前进度）
                </button>
                {transferMsg && (
                  <p className={`text-xs ${transferMsg.ok ? 'text-spirit' : 'text-rose-300'}`}>{transferMsg.text}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
