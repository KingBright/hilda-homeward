import { useState, type PointerEvent } from 'react';
import { useGameStore } from '../state/gameStore';
import type { ChapterDef, ChapterId } from '../state/types';
import { StorybookDialog } from './utils/dialogHelpers';

export interface TitleScreenProps {
  chapters: readonly ChapterDef[];
  onStartNew: () => void;
  onContinue: () => void;
  onJumpChapter: (chapterId: ChapterId) => void;
}

const MOTES = [
  { left: '14%', top: '24%', delay: '0s' },
  { left: '32%', top: '68%', delay: '1.2s' },
  { left: '54%', top: '34%', delay: '2.4s' },
  { left: '72%', top: '58%', delay: '0.7s' },
  { left: '84%', top: '22%', delay: '1.9s' },
  { left: '64%', top: '80%', delay: '3.1s' },
];

export function TitleScreen({
  chapters,
  onStartNew,
  onContinue,
  onJumpChapter,
}: TitleScreenProps) {
  const hasSavedGame = useGameStore((s) => s.hasSavedGame);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const currentScene = useGameStore((s) => s.currentScene);
  const unlockedChapters = useGameStore((s) => s.unlockedChapters);
  const legacySave = useGameStore((s) => s.legacySave);
  const settings = useGameStore((s) => s.settings);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const unlockAllChaptersMemorial = useGameStore((s) => s.unlockAllChaptersMemorial);

  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [chapterDialogOpen, setChapterDialogOpen] = useState(false);

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    if (settings.reducedMotion) return;
    const nx = (e.clientX / window.innerWidth - 0.5) * 18;
    const ny = (e.clientY / window.innerHeight - 0.5) * 12;
    setParallax({ x: -nx, y: -ny });
  };

  return (
    <main className="title-screen" onPointerMove={handlePointerMove}>
      <div
        className="title-screen__bg"
        aria-hidden="true"
        style={{
          backgroundImage: 'url(assets/ui/title-bg.webp)',
          transform: settings.reducedMotion
            ? undefined
            : `translate3d(${parallax.x.toFixed(1)}px, ${parallax.y.toFixed(1)}px, 0) scale(1.04)`,
        }}
      />
      <div className="title-screen__scrim" aria-hidden="true" />
      {!settings.reducedMotion && (
        <>
          <div className="title-screen__rain" aria-hidden="true" />
          <div className="title-screen__motes" aria-hidden="true">
            {MOTES.map((m, i) => (
              <span
                key={i}
                className="title-screen__mote"
                style={{ left: m.left, top: m.top, animationDelay: m.delay }}
              />
            ))}
          </div>
        </>
      )}

      <section className="title-screen__panel" aria-labelledby="title-hero-heading">
        <span className="title-screen__eyebrow">✦ 北欧水粉 2.5D 箱庭解谜绘本 · V5.0</span>
        <h1 id="title-hero-heading" className="title-screen__heading">
          希尔达：黄昏的回声·归途
        </h1>
        <p className="title-screen__tagline">
          雨夜的特洛尔堡响起古老水钟的回声。与枝枝、大卫、芙丽达、阿尔弗一起穿梭 6 座箱庭世界、47 个手绘场景与 27 座可触控微缩机关，护送走失的小巨魔踏上破晓归途。
        </p>

        <div className="title-screen__actions">
          {hasSavedGame && (
            <button type="button" className="sb-btn sb-btn-primary" onClick={onContinue}>
              ▶ 继续冒险（{currentChapter.toUpperCase()} · {currentScene}）
            </button>
          )}
          <button
            type="button"
            className={`sb-btn ${hasSavedGame ? 'sb-btn-soft' : 'sb-btn-primary'}`}
            onClick={onStartNew}
          >
            🏮 开始归途
          </button>
          <button
            type="button"
            className="sb-btn sb-btn-soft"
            onClick={() => setChapterDialogOpen(true)}
          >
            🗺 章节箱庭直达
          </button>
        </div>

        {legacySave.detected && unlockedChapters.length < 6 && (
          <div className="title-screen__legacy">
            <span>
              ✨ 检测到旧版《黄昏的回声》纪念存档！可一键解锁全 6 章箱庭自由漫游。
            </span>
            <button
              type="button"
              className="sb-btn sb-btn-accent"
              onClick={unlockAllChaptersMemorial}
            >
              解锁全 6 章纪念权限
            </button>
          </div>
        )}

        <div className="title-screen__footer">
          <span>支持鼠标/触屏点走 · H 显露热点 · M 箱庭地图 · J 手账</span>
          <div className="pz-btn-row">
            <button type="button" className="sb-btn sb-btn-soft" onClick={toggleMute}>
              {settings.muted ? '🔇 声音已静音' : '🔊 音景开启'}
            </button>
            <button
              type="button"
              className="sb-btn sb-btn-soft"
              aria-pressed={settings.reducedMotion}
              onClick={() => updateSettings({ reducedMotion: !settings.reducedMotion })}
            >
              {settings.reducedMotion ? '✦ 柔和动态：开' : '✦ 柔和动态：关'}
            </button>
          </div>
        </div>
      </section>

      <StorybookDialog
        open={chapterDialogOpen}
        onClose={() => setChapterDialogOpen(false)}
        title="六大箱庭章节直达"
        subtitle="点击任意已解锁章节即可踏入对应箱庭起点"
        badge={`已解锁 ${unlockedChapters.length}/6 章`}
        lightDismiss
      >
        <div className="chapter-grid">
          {chapters.map((ch) => {
            const unlocked = unlockedChapters.includes(ch.id);
            return (
              <article
                key={ch.id}
                className={`chapter-card ${unlocked ? '' : 'is-locked'}`}
              >
                <div className="pz-clue-card__head">
                  <span className="sb-badge">第 {ch.index} 章</span>
                  <span className="sb-code-pill">
                    {ch.sceneIds.length} 场景 · {ch.puzzleIds.length} 机关
                  </span>
                </div>
                <h2 style={{ margin: '0.25rem 0 0', fontSize: '1rem' }}>{ch.title}</h2>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--sb-ink-soft)' }}>
                  {ch.summary}
                </p>
                <button
                  type="button"
                  className={`sb-btn ${unlocked ? 'sb-btn-primary' : 'sb-btn-soft'}`}
                  disabled={!unlocked}
                  onClick={() => {
                    setChapterDialogOpen(false);
                    onJumpChapter(ch.id);
                  }}
                >
                  {unlocked ? `踏入第 ${ch.index} 章 →` : '🔒 尚未解锁'}
                </button>
              </article>
            );
          })}
        </div>
        {unlockedChapters.length < 6 && (
          <div style={{ marginTop: '0.9rem', textAlign: 'right' }}>
            <button
              type="button"
              className="sb-btn sb-btn-soft"
              onClick={unlockAllChaptersMemorial}
            >
              ✦ 自由漫游模式：立即解锁全 6 章体验
            </button>
          </div>
        )}
      </StorybookDialog>
    </main>
  );
}
