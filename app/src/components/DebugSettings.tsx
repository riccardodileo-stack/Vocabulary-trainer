// DEBUG, to remove before the release (with set_challenge_unlimited on the server): a section
// of the Settings with options for testing: challenges without tokens for this account, and the
// first launch again (questions, first words, tour; the words already there are kept).

import { router } from 'expo-router';


import { ChallengeSymbol } from '@/components/ChallengeParts';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { Section } from '@/components/Section';
import { accountProblem } from '@/domain/account';
import { refreshChallengeRewards } from '@/hooks/useChallengeSync';
import { useT } from '@/i18n';
import { setChallengeUnlimited } from '@/services/challenges';
import { showDialog } from '@/services/dialog';
import { useChallengeStore } from '@/store/challengeStore';
import { useOnboardingStore } from '@/store/onboardingStore';
import { useProfileStore } from '@/store/profileStore';

export function DebugSettings() {
  const t = useT();
  const unlimited = useChallengeStore((state) => state.unlimited);
  const signedIn = useProfileStore((state) => state.userId !== null);

  if (!signedIn) {
    return null;
  }

  const change = async (on: boolean) => {
    useChallengeStore.getState().setUnlimited(on);
    try {
      await setChallengeUnlimited(on);
    } catch (error) {
      useChallengeStore.getState().setUnlimited(!on);
      showDialog(t.account.problems[accountProblem(error)]);
    }
    refreshChallengeRewards();
  };

  return (
    <Section title={t.settings.debug} hint={t.settings.debugHint}>
      <ListGroup>
        <ListRow
          icon={<ChallengeSymbol name="debug" size={22} color="textMuted" />}
          label={t.settings.debugUnlimited}
          toggle={{ value: unlimited, onChange: change }}
        />
        <ListRow
          icon={<ChallengeSymbol name="debug" size={22} color="textMuted" />}
          label={t.settings.debugFirstRun}
          hint={t.settings.debugFirstRunHint}
          onPress={() => useOnboardingStore.getState().restart()}
        />
        <ListRow
          icon={<ChallengeSymbol name="debug" size={22} color="textMuted" />}
          label={t.debug.title}
          hint={t.debug.hint}
          onPress={() => router.push('/settings/debug')}
        />
      </ListGroup>
    </Section>
  );
}
