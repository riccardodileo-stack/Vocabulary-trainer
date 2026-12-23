// Small pieces shared by the challenge screens: a player's picture, the symbols they use (no
// emoji: the same kind of symbols as the streak saves), the one-line summary of a challenge's
// settings and its status line.

import { SymbolView } from '@/components/SymbolView';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { AVATAR_PRESETS, isAvatarId } from '@/content/avatars';
import type { ChallengePlayer, ChallengeSettings, ChallengeSummary } from '@/domain/challenge';
import { LANGUAGES } from '@/domain/languages';
import type { Translations } from '@/i18n/en';
import { photoUrl } from '@/services/account';
import { iconSize, useTheme, type ThemeColors } from '@/theme';

/** SF Symbols on iOS, Material Symbols on Android and the web. */
export const CHALLENGE_SYMBOLS = {
  duel: { ios: 'figure.fencing', android: 'swords', web: 'swords' },
  dice: { ios: 'dice.fill', android: 'casino', web: 'casino' },
  timer: { ios: 'timer', android: 'timer', web: 'timer' },
  right: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  wrong: { ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' },
  trophy: { ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' },
  save: { ios: 'checkmark.shield.fill', android: 'verified_user', web: 'verified_user' },
  pointer: { ios: 'arrowtriangle.down.fill', android: 'arrow_drop_down', web: 'arrow_drop_down' },
  token: { ios: 'ticket.fill', android: 'confirmation_number', web: 'confirmation_number' },
  debug: { ios: 'ladybug.fill', android: 'bug_report', web: 'bug_report' },
} as const;

export type ChallengeSymbolName = keyof typeof CHALLENGE_SYMBOLS;

/** One of the symbols above, in a theme color. Decorative: the text next to it says the same. */
export function ChallengeSymbol({
  name,
  size = iconSize.sm,
  color = 'primaryStrong',
}: {
  name: ChallengeSymbolName;
  size?: number;
  color?: keyof ThemeColors;
}) {
  const { colors } = useTheme();
  return <SymbolView name={CHALLENGE_SYMBOLS[name]} size={size} tintColor={colors[color]} accessible={false} />;
}

export function PlayerAvatar({ player, size }: { player: ChallengePlayer; size: number }) {
  const preset = player.avatar && isAvatarId(player.avatar) ? player.avatar : AVATAR_PRESETS[0].id;
  return (
    <Avatar avatar={player.photoPath ? { kind: 'photo', uri: photoUrl(player.photoPath) } : { kind: 'preset', id: preset }} size={size} />
  );
}

/** "🇬🇧 · Lista integrata · Principiante · Cibo · Scelta multipla · 8 parole". */
export function settingsSummary(t: Translations, settings: ChallengeSettings): string {
  const parts: string[] = [LANGUAGES[settings.source].flag];
  if (settings.words === 'bank') {
    parts.push(t.challenges.wordsBank);
    if (settings.level !== 'all') parts.push(t.challenges.levels[settings.level]);
    if (settings.randomTopic) parts.push(t.challenges.randomTopicShort);
    else if (settings.topics.length > 0) parts.push(settings.topics.map((topic) => t.topicsShort[topic]).join(', '));
  } else {
    parts.push(t.challenges.wordsDictionaries);
  }
  parts.push(settings.quiz === 'choice' ? t.challenges.quizChoice : t.challenges.quizWritten);
  parts.push(t.common.words(settings.count));
  parts.push(t.challenges.bestOf(settings.rounds));
  return parts.join(' · ');
}

/** Hours left before the turn runs out (at least 0). */
export function hoursLeft(deadline: string | null, now: Date = new Date()): number | null {
  if (!deadline) return null;
  return Math.max(0, Math.ceil((Date.parse(deadline) - now.getTime()) / 3_600_000));
}

/** What a challenge is waiting for, in one line. */
export function statusLine(t: Translations, challenge: Pick<ChallengeSummary, 'status' | 'next' | 'winner' | 'turnDeadline' | 'opponent' | 'challenger' | 'round'>): string {
  const nick = challenge.opponent.nickname;
  switch (challenge.status) {
    case 'active': {
      const hours = hoursLeft(challenge.turnDeadline);
      const left = hours === null ? '' : ` · ${t.challenges.hoursLeft(hours)}`;
      if (challenge.next === 'wait') {
        return challenge.round <= 1 && challenge.challenger ? `${t.challenges.waitingAccept(nick)}${left}` : `${t.challenges.theirTurn(nick)}${left}`;
      }
      return `${t.challenges.yourTurn}${left}`;
    }
    case 'finished':
      return challenge.winner === 'me' ? t.challenges.won : challenge.winner === 'them' ? t.challenges.lost : t.challenges.draw;
    case 'expired':
      return challenge.winner === 'me' ? t.challenges.wonExpired : challenge.winner === 'them' ? t.challenges.lostExpired : t.challenges.expired;
    case 'declined':
      return challenge.challenger ? t.challenges.declinedByThem(nick) : t.challenges.declinedByMe;
    case 'cancelled':
      return t.challenges.cancelled;
  }
}

/** The tokens as a row of tickets: the ones left in color, the ones used grey. */
export function TokenRow({ tokens, max, unlimited }: { tokens: number; max: number; unlimited: boolean }) {
  return (
    <View style={tokenStyles.row}>
      {Array.from({ length: max }, (_, i) => (
        <View key={i} style={!unlimited && i >= tokens && tokenStyles.used}>
          <ChallengeSymbol name="token" size={iconSize.md} color={unlimited || i < tokens ? 'primary' : 'textMuted'} />
        </View>
      ))}
    </View>
  );
}

const tokenStyles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  used: { opacity: 0.35 },
});
