// The account, in the settings: leaving it on this phone (words and progress go away with it, once they
// are safe on the server), or deleting it for good (hooks/leaveAccount.ts).

import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/Button';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { accountProblem } from '@/domain/account';
import { deleteAccountHere, leaveAccount, NOT_SAVED } from '@/hooks/leaveAccount';
import { useT } from '@/i18n';
import { showDialog } from '@/services/dialog';
import { useProfileStore } from '@/store/profileStore';

export default function AccountSettingsScreen() {
  const t = useT();
  const isGuest = useProfileStore((state) => state.isGuest);
  const email = useProfileStore((state) => state.email);
  const nickname = useProfileStore((state) => state.nickname);

  const [busy, setBusy] = useState<'leaving' | 'deleting' | null>(null);

  const run = async (what: 'leaving' | 'deleting', action: () => Promise<void>) => {
    setBusy(what);
    try {
      await action();
    } catch (error) {
      const notSaved = error instanceof Error && error.message === NOT_SAVED;
      showDialog(notSaved ? t.profile.notSavedTitle : t.account.problems[accountProblem(error)], notSaved ? t.profile.notSavedMessage : undefined);
    }
    setBusy(null);
  };

  const askSignOut = () =>
    showDialog(t.profile.signOutTitle, isGuest ? t.profile.signOutGuest : t.profile.signOutRegistered, [
      { text: t.common.cancel, style: 'cancel' },
      // A guest loses everything: first the way not to
      ...(isGuest ? [{ text: t.profile.register, onPress: () => router.push('/profile/register') }] : []),
      { text: isGuest ? t.profile.signOutGuestConfirm : t.profile.signOut, style: 'destructive', onPress: () => run('leaving', leaveAccount) },
    ]);

  const askDelete = () =>
    showDialog(t.profile.deleteTitle, t.profile.deleteAsk, [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.profile.deleteKeep, onPress: () => run('deleting', () => deleteAccountHere({ removeWords: false })) },
      { text: t.profile.deleteRemove, style: 'destructive', onPress: () => run('deleting', () => deleteAccountHere({ removeWords: true })) },
    ]);

  return (
    <Screen>
      <ListGroup>
        <ListRow label={t.profile.accountType} value={isGuest ? t.profile.guest : email} />
        <ListRow label={t.profile.nickname} value={nickname ? `@${nickname}` : t.profile.notSet} />
      </ListGroup>

      <Section title={t.profile.signOut} hint={isGuest ? t.profile.signOutGuest : t.profile.signOutRegistered}>
        <Button
          label={busy === 'leaving' ? t.profile.savingBeforeLeaving : t.profile.signOut}
          tone="secondary"
          disabled={busy !== null}
          onPress={askSignOut}
        />
      </Section>

      <Section title={t.profile.deleteAccount} hint={t.profile.deleteMessage}>
        <Button
          label={t.profile.deleteAccount}
          tone="danger"
          disabled={busy !== null}
          onPress={askDelete}
        />
      </Section>
    </Screen>
  );
}
