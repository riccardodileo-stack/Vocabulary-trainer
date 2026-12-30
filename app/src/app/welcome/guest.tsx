// Continue as a guest: choose nickname and avatar. The server creates an account without email
// (its hidden id is the key of the user) and the profile with a unique friend code.
// What the user already had on this phone (nick, avatar, friend code) is offered again.

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AgeConfirm } from '@/components/AgeConfirm';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { NameField } from '@/components/NameField';
import { NicknameField, type NicknameStatus } from '@/components/NicknameField';
import { ProfilePictureChooser } from '@/components/ProfilePictureChooser';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { randomAvatarId } from '@/content/avatars';
import { accountProblem } from '@/domain/account';
import { isNameClean } from '@/domain/nameFilter';
import { finishProfile } from '@/hooks/useAccountSession';
import { useT } from '@/i18n';
import { currentUserId, signInAsGuest } from '@/services/account';
import { useProfileStore } from '@/store/profileStore';
import { spacing } from '@/theme';

export default function WelcomeGuestScreen() {
  const t = useT();
  const local = useProfileStore();
  const [nickname, setNickname] = useState(local.nickname);
  const [name, setName] = useState(local.name);
  const [avatar, setAvatar] = useState(local.avatar.kind === 'preset' ? local.avatar.id : randomAvatarId());
  // A photo already on the phone (profile from before accounts) is offered again
  const [photo, setPhoto] = useState<string | null>(local.avatar.kind === 'photo' ? local.avatar.uri : null);
  const [nicknameStatus, setNicknameStatus] = useState<NicknameStatus>('empty');
  const [oldEnough, setOldEnough] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      // A guest account created a moment ago (e.g. the nick was taken) is used again
      if (!(await currentUserId())) {
        await signInAsGuest();
      }
      await finishProfile(nickname, avatar, photo, name.trim());
    } catch (startError) {
      setError(t.account.problems[accountProblem(startError)]);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Section title={t.welcome.nicknameTitle} hint={t.welcome.nicknameHint}>
        <NicknameField value={nickname} onChange={setNickname} onStatus={setNicknameStatus} />
      </Section>

      <Section title={t.welcome.nameTitle} hint={t.editProfile.nameHint}>
        <NameField value={name} onChange={setName} />
      </Section>

      <Section title={t.welcome.avatarTitle}>
        <ProfilePictureChooser avatar={avatar} photo={photo} onAvatar={setAvatar} onPhoto={setPhoto} />
      </Section>

      <View style={styles.footer}>
        <AgeConfirm value={oldEnough} onChange={setOldEnough} />
        {error ? <AppText color="danger">{error}</AppText> : null}
        <Button label={t.welcome.start} onPress={start} disabled={busy || !oldEnough || nicknameStatus !== 'free' || !isNameClean(name)} />
        <AppText variant="small" color="textMuted">
          {t.welcome.guestHint}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: {
    gap: spacing.sm,
  },
});
