// Correcting a word from inside a quiz (Report a problem → Correct the word): the same form as
// the dictionary, in a sheet over the quiz, so the quiz goes on where it was.

import { router, useLocalSearchParams } from 'expo-router';
import { Keyboard, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { HeaderButton } from '@/components/HeaderButton';
import { Screen } from '@/components/Screen';
import { WordForm } from '@/components/WordForm';
import { belongsToPair, hasSameTerm } from '@/domain/word';
import { useT } from '@/i18n';
import { useWord, useWordStore } from '@/store/wordStore';
import { spacing } from '@/theme';

export default function EditWordSheet() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const word = useWord(id);

  const close = () => {
    Keyboard.dismiss();
    router.back();
  };

  return (
    <Screen sheet contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <AppText variant="title" accessibilityRole="header" style={styles.title}>
          {t.wordForm.editTitle}
        </AppText>
        <HeaderButton label={t.common.cancel} onPress={close} />
      </View>
      {word ? (
        <WordForm
          pair={{ source: word.sourceLang, target: word.targetLang }}
          initialWord={word}
          onSave={(input) => {
            const { words, updateWord } = useWordStore.getState();
            const pair = { source: word.sourceLang, target: word.targetLang };
            if (words.some((other) => other.id !== word.id && belongsToPair(other, pair) && hasSameTerm(other, input.term))) {
              return t.wordForm.errorDuplicate;
            }
            updateWord(word.id, input);
            close();
            return null;
          }}
        />
      ) : (
        <AppText color="textMuted">{t.wordForm.notFound}</AppText>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { flex: 1 },
});
