// The field of the name (optional, seen only by the user): in "Edit profile" and when the profile
// is created (app/welcome/). `isNameClean` (domain/nameFilter.ts) says whether it can be saved.

import type { Ref } from 'react';

import { isNameClean } from '@/domain/nameFilter';
import { useT } from '@/i18n';

import { AppText } from './AppText';
import { TextField, type TextFieldRef } from './TextField';

const NAME_MAX_LENGTH = 30;

type NameFieldProps = {
  value: string;
  onChange: (name: string) => void;
  /** The "done" key of the keyboard. */
  onSubmit?: () => void;
  ref?: Ref<TextFieldRef>;
};

export function NameField({ value, onChange, onSubmit, ref }: NameFieldProps) {
  const t = useT();

  return (
    <>
      <TextField
        ref={ref}
        value={value}
        onChangeText={onChange}
        placeholder={t.editProfile.namePlaceholder}
        accessibilityLabel={t.profile.name}
        maxLength={NAME_MAX_LENGTH}
        autoCorrect={false}
        textContentType="name"
        returnKeyType="done"
        onSubmitEditing={onSubmit}
      />
      {isNameClean(value) ? null : (
        <AppText variant="small" color="danger" accessibilityLiveRegion="polite">
          {t.editProfile.nameNotAllowed}
        </AppText>
      )}
    </>
  );
}
