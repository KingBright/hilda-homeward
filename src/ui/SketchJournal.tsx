import { useId } from 'react';
import { soundscapeEngine } from '../engine/audio/SoundscapeEngine';
import { useGameStore } from '../state/gameStore';
import type {
  ChapterDef,
  ClueEntry,
  HintTier,
  ObservationSketchEntry,
} from '../state/types';
import { StorybookDialog } from './utils/dialogHelpers';

export interface SketchJournalProps {
  open: boolean;
  onClose: () => void;
  chapter: ChapterDef;
  allClues: readonly ClueEntry[];
  allSketches: readonly ObservationSketchEntry[];
}

export function SketchJournal({
  open,
  onClose,
  chapter,
  allClues,
  allSketches,
}: SketchJournalProps) {
  const journalTab = useGameStore((s) => s.journalTab);
  const setJournalTab = useGameStore((s) => s.setJournalTab);
  const unlockedClueIds = useGameStore((s) => s.clues);
  const unlockedSketchIds = useGameStore((s) => s.sketches);
  const flags = useGameStore((s) => s.flags);
  const revealedHintTiers = useGameStore((s) => s.revealedHintTiers);
  const revealHintTier = useGameStore((s) => s.revealHintTier);

  const tabPrefix = useId();
  const unlockedClues = allClues.filter((c) => unlockedClueIds.includes(c.id));

  // 筛选当前章仍活跃的提示条目（未完成且满足前置）
  const activeHints = chapter.hints.filter(
    (h) => !flags[h.targetFlag] && (!h.prereqFlag || flags[h.prereqFlag]),
  );
  const displayHints = activeHints.length > 0 ? activeHints : chapter.hints.slice(-2);

  const tabs: Array<{ id: 'clues' | 'hints' | 'sketches'; label: string }> = [
    { id: 'clues', label: `📌 当前线索板 (${unlockedClues.length})` },
    { id: 'hints', label: '✏️ 3 级涂鸦提示本' },
    { id: 'sketches', label: `🎨 观察图鉴 (${unlockedSketchIds.length}/${Math.max(18, allSketches.length)})` },
  ];

  const handleReveal = (hintId: string, tier: HintTier) => {
    soundscapeEngine.playMechanismSfx('paper');
    revealHintTier(hintId, tier);
  };

  return (
    <StorybookDialog
      open={open}
      onClose={onClose}
      title="希尔达的冒险手账"
      subtitle={`第 ${chapter.index} 章 · ${chapter.title}`}
      badge="北欧手绘档案"
      lightDismiss
    >
      <div className="journal-tabs" role="tablist" aria-label="手账分页">
        {tabs.map((tab) => {
          const selected = journalTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`${tabPrefix}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${tabPrefix}-panel-${tab.id}`}
              className={`sb-btn ${selected ? 'sb-btn-primary' : 'sb-btn-soft'}`}
              onClick={() => {
                soundscapeEngine.playMechanismSfx('paper');
                setJournalTab(tab.id);
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 标签 1：当前线索板 */}
      {journalTab === 'clues' && (
        <div
          id={`${tabPrefix}-panel-clues`}
          role="tabpanel"
          aria-labelledby={`${tabPrefix}-tab-clues`}
        >
          {unlockedClues.length === 0 ? (
            <div className="journal-card">
              <h2>线索板暂时空白</h2>
              <p>
                多观察房间里的星象图、黑板、蓝图与壁画，或与伙伴对话，希尔达会自动把关键密码与跨房间线索抄录到这里！
              </p>
            </div>
          ) : (
            <div className="journal-grid">
              {unlockedClues.map((clue) => (
                <article key={clue.id} className="journal-card">
                  <div className="pz-clue-card__head">
                    <h2>{clue.title}</h2>
                    {clue.symbolCode && <span className="sb-code-pill">{clue.symbolCode}</span>}
                  </div>
                  <p>
                    <strong>{clue.summary}</strong>
                  </p>
                  <p>{clue.detail}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 标签 2：3 级渐进涂鸦提示本 */}
      {journalTab === 'hints' && (
        <div
          id={`${tabPrefix}-panel-hints`}
          role="tabpanel"
          aria-labelledby={`${tabPrefix}-tab-hints`}
          style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
        >
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--sb-ink-soft)' }}>
            为了保留解谜的乐趣，提示分为 3 级逐层展开：先看涂鸦方向，卡住再展开逻辑指引或精确步骤。
          </p>
          {displayHints.length === 0 ? (
            <div className="journal-card">
              <h2>本章目标已经全部达成！</h2>
              <p>打开箱庭地图前往出口，继续下一段温暖的旅途吧！</p>
            </div>
          ) : (
            displayHints.map((hint, idx) => {
              const tier = revealedHintTiers[hint.id] ?? 1;
              const completed = Boolean(flags[hint.targetFlag]);
              return (
                <article key={hint.id} className="journal-card">
                  <div className="pz-clue-card__head">
                    <h2>
                      涂鸦便签 #{idx + 1} {hint.sceneId ? `（场景 ${hint.sceneId}）` : ''}
                    </h2>
                    {completed && <span className="pz-pill is-ok">✓ 已完成</span>}
                  </div>

                  <div className="hint-tier-box">
                    <strong>① 方向涂鸦：</strong>
                    {hint.tier1Doodle}
                  </div>

                  {tier >= 2 && (
                    <div className="hint-tier-box tier-2">
                      <strong>② 逻辑提示：</strong>
                      {hint.tier2Logic}
                    </div>
                  )}

                  {tier >= 3 && (
                    <div className="hint-tier-box tier-3">
                      <strong>③ 精确步骤：</strong>
                      {hint.tier3Steps}
                    </div>
                  )}

                  <div className="pz-btn-row" style={{ marginTop: '0.6rem' }}>
                    {tier < 2 && (
                      <button
                        type="button"
                        className="sb-btn sb-btn-soft"
                        onClick={() => handleReveal(hint.id, 2)}
                      >
                        翻看第 2 级逻辑提示
                      </button>
                    )}
                    {tier === 2 && (
                      <button
                        type="button"
                        className="sb-btn sb-btn-primary"
                        onClick={() => handleReveal(hint.id, 3)}
                      >
                        翻看第 3 级精确步骤
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* 标签 3：全 6 章 18 处隐藏观察图鉴 */}
      {journalTab === 'sketches' && (
        <div
          id={`${tabPrefix}-panel-sketches`}
          role="tabpanel"
          aria-labelledby={`${tabPrefix}-tab-sketches`}
        >
          <div className="journal-grid">
            {allSketches.map((sketch) => {
              const unlocked = unlockedSketchIds.includes(sketch.id);
              return (
                <article
                  key={sketch.id}
                  className="journal-card"
                  style={unlocked ? undefined : { opacity: 0.62 }}
                >
                  <div className="pz-clue-card__head">
                    <h2>{unlocked ? `🎨 ${sketch.title}` : '❔ 未收录风物素描'}</h2>
                    <span className="sb-code-pill">场景 {sketch.sceneId}</span>
                  </div>
                  {unlocked ? (
                    <>
                      <p>
                        <strong>{sketch.caption}</strong>
                      </p>
                      <p>{sketch.flavorNote}</p>
                    </>
                  ) : (
                    <p>在场景 {sketch.sceneId} 细心观察周围景物与小生灵即可收入图鉴。</p>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </StorybookDialog>
  );
}
