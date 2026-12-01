import { useCallback, useEffect, useRef, useState } from 'react';
import { getCastProfile, resolveExpressionCrop } from '../content/cast';
import { soundscapeEngine } from '../engine/audio/SoundscapeEngine';
import { useGameStore } from '../state/gameStore';
import type { ExpressionId } from '../state/types';

const EXPRESSION_LABELS: Record<ExpressionId, string> = {
  neutral: '平静',
  curious: '好奇',
  happy: '开心',
  warm: '温暖',
  surprised: '惊讶',
  worried: '担忧',
  thinking: '思索',
  determined: '坚定',
  scared: '紧张',
  sleepy: '困倦',
  proud: '自豪',
};

export function DialogueBox() {
  const dialogueQueue = useGameStore((s) => s.dialogueQueue);
  const dialogueIndex = useGameStore((s) => s.dialogueIndex);
  const advanceDialogue = useGameStore((s) => s.advanceDialogue);
  const selectDialogueChoice = useGameStore((s) => s.selectDialogueChoice);
  const textSpeed = useGameStore((s) => s.settings.textSpeed);
  const actors = useGameStore((s) => s.actors);

  const line = dialogueQueue[dialogueIndex];
  const [shownChars, setShownChars] = useState(0);
  const [popKey, setPopKey] = useState(0);
  const timerRef = useRef<number | null>(null);

  const fullText = line?.text ?? '';
  const isFinished = shownChars >= fullText.length;

  const clearTypingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const finishTypingNow = useCallback(() => {
    clearTypingTimer();
    setShownChars(fullText.length);
  }, [clearTypingTimer, fullText.length]);

  useEffect(() => {
    clearTypingTimer();
    if (!line) return;
    setPopKey((k) => k + 1);
    if (line.sfx) {
      soundscapeEngine.playMechanismSfx(line.sfx);
    }
    if (textSpeed === 'instant') {
      setShownChars(line.text.length);
      return;
    }
    setShownChars(0);
    const intervalMs = textSpeed === 'fast' ? 16 : 30;
    const pitch =
      line.speaker !== 'narrator' ? getCastProfile(line.speaker).voicePitch : 0.9;
    let count = 0;
    timerRef.current = window.setInterval(() => {
      count += 1;
      setShownChars((prev) => Math.max(prev, count));
      if (count % 3 === 1) {
        soundscapeEngine.playDialogueBlip(pitch);
      }
      if (count >= line.text.length) {
        clearTypingTimer();
      }
    }, intervalMs);

    return clearTypingTimer;
  }, [line, textSpeed, clearTypingTimer]);

  useEffect(() => {
    if (!line) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      const activeTag = (document.activeElement?.tagName ?? '').toLowerCase();
      if (activeTag === 'button' || activeTag === 'input' || activeTag === 'textarea') return;
      e.preventDefault();
      if (!isFinished) {
        finishTypingNow();
      } else if (!line.choices || line.choices.length === 0) {
        advanceDialogue();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [line, isFinished, finishTypingNow, advanceDialogue]);

  if (!line) return null;

  const isNarrator = line.speaker === 'narrator';
  const profile = line.speaker === 'narrator' ? null : getCastProfile(line.speaker);
  const activeExpression: ExpressionId =
    line.expression ??
    (profile ? actors[profile.id]?.expression ?? profile.defaultExpression : 'neutral');

  const resolvedPortrait = profile
    ? resolveExpressionCrop(profile.id, activeExpression)
    : null;

  const bgPosition = resolvedPortrait?.crop
    ? `${resolvedPortrait.crop.cols > 1 ? (resolvedPortrait.crop.col / (resolvedPortrait.crop.cols - 1)) * 100 : 0}% ${resolvedPortrait.crop.rows > 1 ? (resolvedPortrait.crop.row / (resolvedPortrait.crop.rows - 1)) * 100 : 0}%`
    : 'center';

  const bgSize = resolvedPortrait?.crop
    ? `${resolvedPortrait.crop.cols * 100}% ${resolvedPortrait.crop.rows * 100}%`
    : 'cover';

  const handleCardClick = () => {
    if (!isFinished) {
      finishTypingNow();
      return;
    }
    if (!line.choices || line.choices.length === 0) {
      advanceDialogue();
    }
  };

  return (
    <section
      className="dialogue-dock"
      aria-label="剧情对话"
      aria-live="polite"
    >
      <div className="dialogue-card" onClick={handleCardClick}>
        <div className="dialogue-portrait-wrap">
          {resolvedPortrait ? (
            <div
              key={`${profile?.id}-${activeExpression}-${popKey}`}
              className="dialogue-portrait-sprite is-popping"
              role="img"
              aria-label={`${profile?.name}（${EXPRESSION_LABELS[activeExpression]}）`}
              style={{
                backgroundImage: `url(${resolvedPortrait.asset})`,
                backgroundPosition: bgPosition,
                backgroundSize: bgSize,
              }}
            />
          ) : (
            <div
              className="dialogue-portrait-sprite"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '2.1rem',
                background: '#dfd0b3',
              }}
              aria-hidden="true"
            >
              📖
            </div>
          )}
        </div>

        <div>
          <div className="dialogue-meta">
            <span
              className="dialogue-speaker"
              style={profile ? { color: profile.accentColor } : undefined}
            >
              {line.speakerName ?? profile?.name ?? '旅途手记'}
            </span>
            {!isNarrator && (
              <span className="dialogue-mood-tag">{EXPRESSION_LABELS[activeExpression]}</span>
            )}
          </div>

          <p className="dialogue-text">{fullText.slice(0, shownChars)}</p>

          {isFinished && line.choices && line.choices.length > 0 ? (
            <div
              className="dialogue-choices"
              onClick={(e) => e.stopPropagation()}
            >
              {line.choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  className="sb-btn sb-btn-primary"
                  onClick={() => selectDialogueChoice(choice)}
                >
                  ✦ {choice.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="dialogue-footer">
              <span>
                {dialogueIndex + 1} / {dialogueQueue.length}
              </span>
              <button
                type="button"
                className="sb-btn sb-btn-soft"
                style={{ minBlockSize: '30px', padding: '0.2rem 0.7rem' }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleCardClick();
                }}
              >
                {isFinished
                  ? dialogueIndex + 1 < dialogueQueue.length
                    ? '继续 ▸'
                    : '收起 ✓'
                  : '完整显示'}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
