// DEBUG: a section of the Settings with options for testing (the first launch again, with the words
// already there kept; every window, sound and tour on request). Only when the app is started from the
// computer (`__DEV__`): published versions don't have it.

import { router } from 'expo-router';

import { ChallengeSymbol } from '@/components/ChallengeParts';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { Section } from '@/components/Section';
import { useT } from '@/i18n';
import { useOnboardingStore } from '@/store/onboardingStore';
import { useProfileStore } from '@/store/profileStore';

export function DebugSettings() {
  const t = useT();
  const signedIn = useProfileStore((state) => state.userId !== null);

  if (!signedIn) {
    return null;
  }

  return (
    <Section title={t.settings.debug} hint={t.settings.debugHint}>
      <ListGroup>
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
