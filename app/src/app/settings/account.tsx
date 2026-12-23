// The account, in the settings: leaving it on this phone, or deleting it for good.



import { Button } from '@/components/Button';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { accountProblem } from '@/domain/account';
import { useT } from '@/i18n';
import { deleteAccount, signOut } from '@/services/account';
import { showDialog } from '@/services/dialog';
import { useProfileStore } from '@/store/profileStore';

export default function AccountSettingsScreen() {
  const t = useT();
  const isGuest = useProfileStore((state) => state.isGuest);
  const email = useProfileStore((state) => state.email);
  const nickname = useProfileStore((state) => state.nickname);

  const confirm = (title: string, message: string, action: string, run: () => Promise<void>) =>
    showDialog(title, message, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: action,
        style: 'destructive',
        onPress: () => {
          run().catch((error) => showDialog(t.account.problems[accountProblem(error)]));
        },
      },
    ]);

  return (
    <Screen>
      <ListGroup>
        <ListRow label={t.profile.accountType} value={isGuest ? t.profile.guest : email} />
        <ListRow label={t.profile.nickname} value={nickname ? `@${nickname}` : t.profile.notSet} />
      </ListGroup>

      <Section title={t.profile.signOut} hint={isGuest ? t.profile.signOutGuest : t.profile.signOutRegistered}>
        <Button
          label={t.profile.signOut}
          tone="secondary"
          onPress={() => confirm(t.profile.signOutTitle, isGuest ? t.profile.signOutGuest : t.profile.signOutRegistered, t.profile.signOut, signOut)}
        />
      </Section>

      <Section title={t.profile.deleteAccount} hint={t.profile.deleteMessage}>
        <Button
          label={t.profile.deleteAccount}
          tone="danger"
          onPress={() => confirm(t.profile.deleteTitle, t.profile.deleteMessage, t.profile.deleteAccount, deleteAccount)}
        />
      </Section>
    </Screen>
  );
}
