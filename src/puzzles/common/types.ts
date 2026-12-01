import type { MechanismSfxId, PuzzleId } from '../../state/types';

export interface PuzzleComponentProps {
  puzzleId: PuzzleId;
  solved: boolean;
  resetNonce: number;
  onComplete: () => void;
  onPlaySfx: (sfx: MechanismSfxId) => void;
}
