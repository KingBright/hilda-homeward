import { useState } from 'react';
import { useGameStore } from '../state/gameStore';
import type { ClueEntry, MechanismSfxId, PuzzleDef, PuzzleId } from '../state/types';
import { StorybookDialog } from '../ui/utils/dialogHelpers';
import { BrassDialCipher } from './common/BrassDialCipher';
import { EpicyclicGearPuzzle } from './common/EpicyclicGearPuzzle';
import { HydraulicPipeGrid } from './common/HydraulicPipeGrid';
import { KnotGrapplePuzzle } from './common/KnotGrapplePuzzle';
import { LanternDimmerPuzzle } from './common/LanternDimmerPuzzle';
import { LithophonePuzzle } from './common/LithophonePuzzle';
import { OrigamiFoldPuzzle } from './common/OrigamiFoldPuzzle';
import { PendulumEscapementPuzzle } from './common/PendulumEscapementPuzzle';
import { PneumaticSorterPuzzle } from './common/PneumaticSorterPuzzle';
import { PressureBalancePuzzle } from './common/PressureBalancePuzzle';
import { PrismOpticsPuzzle } from './common/PrismOpticsPuzzle';
import { PulleyRigPuzzle } from './common/PulleyRigPuzzle';
import { RatchetWinchPuzzle } from './common/RatchetWinchPuzzle';
import { ResonanceWavePuzzle } from './common/ResonanceWavePuzzle';
import { RuneMosaicPuzzle } from './common/RuneMosaicPuzzle';
import { SteelyardBalancePuzzle } from './common/SteelyardBalancePuzzle';
import { StormAnchorPuzzle } from './common/StormAnchorPuzzle';
import { ValveInterlockPuzzle } from './common/ValveInterlockPuzzle';
import { VernierLadderPuzzle } from './common/VernierLadderPuzzle';
import { PUZZLE_DEFS } from './solvers';

export interface PuzzleRegistryProps {
  onPlaySfx: (sfx: MechanismSfxId) => void;
  availableClues: readonly ClueEntry[];
  puzzleDefs?: Record<PuzzleId, PuzzleDef>;
}

export function PuzzleRegistry({
  onPlaySfx,
  availableClues,
  puzzleDefs = PUZZLE_DEFS,
}: PuzzleRegistryProps) {
  const activePuzzleId = useGameStore((s) => s.activePuzzleId);
  const puzzles = useGameStore((s) => s.puzzles);
  const closePuzzle = useGameStore((s) => s.closePuzzle);
  const solvePuzzle = useGameStore((s) => s.solvePuzzle);
  const showToast = useGameStore((s) => s.showToast);

  const [resetNonce, setResetNonce] = useState(0);
  const [showClueDrawer, setShowClueDrawer] = useState(false);

  const def = activePuzzleId ? puzzleDefs[activePuzzleId] ?? PUZZLE_DEFS[activePuzzleId] : null;
  const isSolved = activePuzzleId ? puzzles[activePuzzleId]?.status === 'solved' : false;

  const relatedClues = def
    ? availableClues.filter(
        (c) =>
          c.chapterId === def.chapterId ||
          c.relatedPuzzles?.includes(def.id) ||
          def.clueRefs?.includes(c.id),
      )
    : [];

  const handleComplete = (puzzleId: PuzzleId) => {
    const targetDef = puzzleDefs[puzzleId] ?? PUZZLE_DEFS[puzzleId];
    solvePuzzle(puzzleId, {
      rewardFlags: targetDef.rewardFlags,
      rewardItems: targetDef.rewardItems,
      rewardClues: targetDef.rewardClues,
      dialogue: targetDef.solveDialogue,
    });
    showToast(`机关已解开：${targetDef.code} ${targetDef.title}`, 'sparkle');
  };

  const renderMechanism = (puzzleId: PuzzleId) => {
    const commonProps = {
      puzzleId,
      solved: isSolved,
      resetNonce,
      onComplete: () => handleComplete(puzzleId),
      onPlaySfx,
    };

    switch (PUZZLE_DEFS[puzzleId].mechanismKind) {
      case 'origami_fold':
        return <OrigamiFoldPuzzle {...commonProps} />;
      case 'pulley_rig':
        return <PulleyRigPuzzle {...commonProps} />;
      case 'brass_dial':
        return <BrassDialCipher {...commonProps} />;
      case 'ratchet_winch':
        return <RatchetWinchPuzzle {...commonProps} />;
      case 'knot_grapple':
        return <KnotGrapplePuzzle {...commonProps} />;
      case 'pneumatic_sorter':
        return <PneumaticSorterPuzzle {...commonProps} />;
      case 'vernier_ladder':
        return <VernierLadderPuzzle {...commonProps} />;
      case 'hydraulic_pipes':
        return <HydraulicPipeGrid {...commonProps} />;
      case 'pressure_balance':
        return <PressureBalancePuzzle {...commonProps} />;
      case 'steelyard_balance':
        return <SteelyardBalancePuzzle {...commonProps} />;
      case 'prism_optics':
        return <PrismOpticsPuzzle {...commonProps} />;
      case 'lantern_dimmer':
        return <LanternDimmerPuzzle {...commonProps} />;
      case 'lithophone':
        return <LithophonePuzzle {...commonProps} />;
      case 'rune_mosaic':
        return <RuneMosaicPuzzle {...commonProps} />;
      case 'epicyclic_gear':
        return <EpicyclicGearPuzzle {...commonProps} />;
      case 'pendulum_escapement':
        return <PendulumEscapementPuzzle {...commonProps} />;
      case 'valve_interlock':
        return <ValveInterlockPuzzle {...commonProps} />;
      case 'resonance_wave':
        return <ResonanceWavePuzzle {...commonProps} />;
      case 'storm_anchor':
        return <StormAnchorPuzzle {...commonProps} />;
    }
  };

  return (
    <StorybookDialog
      open={Boolean(activePuzzleId && def)}
      onClose={() => {
        setShowClueDrawer(false);
        closePuzzle();
      }}
      title={def ? def.title : '微缩机关工作台'}
      subtitle={def?.subtitle}
      badge={def ? `${def.code}${isSolved ? ' · 已解开 ✓' : ''}` : undefined}
      lightDismiss={false}
      variant="workbench"
      headerActions={
        activePuzzleId && (
          <>
            <button
              type="button"
              className={`sb-btn sb-btn-soft ${showClueDrawer ? 'is-active' : ''}`}
              aria-expanded={showClueDrawer}
              onClick={() => {
                onPlaySfx('paper');
                setShowClueDrawer((v) => !v);
              }}
            >
              📓 线索对照 ({relatedClues.length})
            </button>
            <button
              type="button"
              className="sb-btn sb-btn-soft"
              onClick={() => {
                onPlaySfx('click');
                setResetNonce((n) => n + 1);
              }}
            >
              ↺ 复位机关
            </button>
          </>
        )
      }
    >
      {activePuzzleId && (
        <div className="pz-workbench-layout">
          <div className="pz-workbench-main">{renderMechanism(activePuzzleId)}</div>
          {showClueDrawer && (
            <aside className="pz-clue-drawer" aria-label="手账线索对照">
              <h2 className="pz-clue-drawer__title">手账线索速查</h2>
              {relatedClues.length === 0 ? (
                <p className="pz-clue-empty">
                  本章尚未抄录相关线索卡，也可先在附近房间探索或随时查看涂鸦提示本。
                </p>
              ) : (
                <ul className="pz-clue-list">
                  {relatedClues.map((clue) => (
                    <li key={clue.id} className="pz-clue-card">
                      <div className="pz-clue-card__head">
                        <strong>{clue.title}</strong>
                        {clue.symbolCode && <span className="sb-code-pill">{clue.symbolCode}</span>}
                      </div>
                      <p>{clue.summary}</p>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          )}
        </div>
      )}
    </StorybookDialog>
  );
}
