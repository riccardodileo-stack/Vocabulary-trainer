// "Add a friend" in the friends sheet (app/friends.tsx): one field for a nickname (searched as
// you type, after SEARCH_DELAY_MS) or a friend code (a button sends the request), the results with
// what each person offers (Add, Accept, request sent, already a friend) and how the request went.

import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Section } from '@/components/Section';
import { TextField } from '@/components/TextField';
import { accountProblem, nicknameQuery, type FriendRequestResult, type ProfileSearchResult } from '@/domain/account';
import { isValidFriendCode, normalizeFriendCode } from '@/domain/profile';
import { useT } from '@/i18n';
import { searchProfiles, sendFriendRequest, sendFriendRequestByNick } from '@/services/account';
import { useTheme } from '@/theme';

import { FriendRow } from './FriendRow';

/** Wait after the last key before searching nicknames. */
const SEARCH_DELAY_MS = 400;

/** The last answer of the nickname search: results, or what went wrong. */
type Found = { query: string; round: number } & ({ results: ProfileSearchResult[] } | { message: string });

/** onChanged: a request was sent or accepted (the sheet reloads its lists). */
export function AddFriendCard({ onChanged }: { onChanged: () => void }) {
  const t = useT();
  const { colors } = useTheme();
  // What's typed: a nickname (or its beginning) or a friend code
  const [text, setText] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [searchRound, setSearchRound] = useState(0);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ text: string; good: boolean } | null>(null);

  const code = normalizeFriendCode(text);
  const isCode = isValidFriendCode(code);
  const query = nicknameQuery(text);

  // Nickname search, a moment after the last key (and again after a request: relations change)
  useEffect(() => {
    if (!query) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchProfiles(query)
        .then((results) => !cancelled && setFound({ query, round: searchRound, results }))
        .catch((error) => {
          if (!cancelled) {
            setFound({ query, round: searchRound, message: t.account.problems[accountProblem(error)] });
          }
        });
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, searchRound, t]);
  // The answer shown is the one for what's typed now; until it arrives, "searching".
  // After a request the old results stay on screen while they are refreshed.
  const current = query && found?.query === query ? found : null;
  const searching = Boolean(query) && (!current || current.round !== searchRound);
  const results = current && 'results' in current ? current.results : null;

  // Sends a request (by code or by nickname) and tells how it went
  const send = async (request: () => Promise<FriendRequestResult>, clearField: boolean) => {
    setSending(true);
    setResult(null);
    try {
      const answer = await request();
      const good = answer === 'sent' || answer === 'accepted';
      setResult({ text: t.friends.results[answer], good });
      if (good && clearField) {
        setText('');
      }
      onChanged();
      setSearchRound((round) => round + 1);
    } catch (error) {
      setResult({ text: t.account.problems[accountProblem(error)], good: false });
    } finally {
      setSending(false);
    }
  };

  const sendCode = () => send(() => sendFriendRequest(code), true);

  // What each search result offers, by how the person is related to the user
  const searchAction = (person: ProfileSearchResult) => {
    switch (person.relation) {
      case 'none':
        return <Button label={t.friends.add} size="sm" disabled={sending} onPress={() => send(() => sendFriendRequestByNick(person.nickname), false)} />;
      case 'incoming':
        return <Button label={t.friends.accept} size="sm" disabled={sending} onPress={() => send(() => sendFriendRequestByNick(person.nickname), false)} />;
      case 'outgoing':
        return (
          <AppText variant="small" color="textMuted">
            {t.friends.relation.outgoing}
          </AppText>
        );
      case 'friend':
        return (
          <AppText variant="small" color="primary">
            {t.friends.relation.friend}
          </AppText>
        );
    }
  };

  return (
    <Card>
      <Section title={t.friends.addTitle}>
        <TextField
          value={text}
          onChangeText={(next) => {
            setText(next);
            setResult(null);
          }}
          placeholder={t.friends.searchPlaceholder}
          accessibilityLabel={t.friends.searchPlaceholder}
          style={{ backgroundColor: colors.cardMuted }}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={21}
          returnKeyType={isCode ? 'send' : 'search'}
          onSubmitEditing={() => isCode && sendCode()}
        />
        {!text.trim() ? (
          <AppText variant="small" color="textMuted">
            {t.friends.addHint}
          </AppText>
        ) : null}
        {isCode ? <Button label={t.friends.sendToCode(code)} onPress={sendCode} disabled={sending} /> : null}
        {text.trim() && !isCode && !query ? (
          <AppText variant="small" color="textMuted">
            {t.friends.searchHint}
          </AppText>
        ) : null}
        {searching && !results ? (
          <AppText variant="small" color="textMuted">
            {t.friends.searching}
          </AppText>
        ) : null}
        {current && 'message' in current && !searching ? <AppText color="danger">{current.message}</AppText> : null}
        {results && results.length === 0 && !searching && !isCode ? (
          <AppText variant="small" color="textMuted">
            {t.friends.noResults(query ?? '')}
          </AppText>
        ) : null}
        {results && results.length > 0 ? (
          <Appear>
            <Card style={styles.list}>
              {results.map((person) => (
                <FriendRow key={person.nickname} entry={person}>
                  {searchAction(person)}
                </FriendRow>
              ))}
            </Card>
          </Appear>
        ) : null}
        {result ? (
          <Appear>
            <AppText color={result.good ? 'primary' : 'danger'} accessibilityLiveRegion="polite">
              {result.text}
            </AppText>
          </Appear>
        ) : null}
      </Section>
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: 0 },
});
