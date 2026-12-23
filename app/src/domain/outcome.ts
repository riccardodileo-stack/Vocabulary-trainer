// How a training or a challenge ended, for the end screens (components/OutcomeCard.tsx):
// colors, symbol, Goricheco, confetti and sound change with it.
// Training: 100% perfect (blue), at least 80% great (dark green), at least 50% ok (light green),
// less: review (red). Challenge: won, lost, tie; waiting = the other hasn't played the round yet.

export type Outcome = 'perfect' | 'great' | 'ok' | 'review' | 'won' | 'lost' | 'tie' | 'waiting';

export function trainingOutcome(correct: number, total: number): Outcome {
  if (total <= 0) return 'ok';
  const share = correct / total;
  if (share >= 1) return 'perfect';
  if (share >= 0.8) return 'great';
  if (share >= 0.5) return 'ok';
  return 'review';
}

export function trainingPose(correct: number, total: number) {
  if (total <= 0) return 'cosi-cosi';

  const share = correct / total;

  if (share >= 1) return 'vittoria-assoluta';
  if (share >= 0.7) return 'vittoria';
  if (share >= 0.5) return 'cosi-cosi';
  if (share >= 0.2) return 'sconfitta';
  return 'sconfitta-assoluta';
}

/** `undefined` = no result of the other yet; `null` = tie. */
export function challengeOutcome(winner: 'me' | 'them' | null | undefined): Outcome {
  if (winner === undefined) return 'waiting';
  return winner === 'me' ? 'won' : winner === 'them' ? 'lost' : 'tie';
}

/** Confetti only for the good ones. */
export function celebrates(outcome: Outcome): boolean {
  return outcome === 'perfect' || outcome === 'great' || outcome === 'won';
}

/** The sound of the end screen (files in assets/sounds, see services/sounds.ts). */
export function outcomeSound(outcome: Outcome): 'perfect' | 'win' | 'finish' | 'lose' {
  switch (outcome) {
    case 'perfect':
      return 'perfect';
    case 'great':
    case 'won':
      return 'win';
    case 'review':
    case 'lost':
      return 'lose';
    default:
      return 'finish';
  }
}

/** The vibration of the end screen (services/haptics.ts), with the sound. */
export function outcomeHaptic(outcome: Outcome): 'perfect' | 'success' | 'neutral' | 'down' {
  switch (outcome) {
    case 'perfect':
      return 'perfect';
    case 'great':
    case 'won':
      return 'success';
    case 'review':
    case 'lost':
      return 'down';
    default:
      return 'neutral';
  }
}
