// Messages and questions to the user. iOS shows its own alert; on Android every maker draws it in its
// own way, so there it is ours (components/AppDialog.tsx, mounted by the root layout).

import { Alert, Platform } from 'react-native';
import { create } from 'zustand';

export type DialogButton = {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
};

type Dialog = { id: number; title: string; message?: string; buttons: DialogButton[] };

type DialogState = {
  /** The first is on screen, the others wait for it to be closed. */
  queue: Dialog[];
  close: (id: number) => void;
};

export const useDialogStore = create<DialogState>()((set) => ({
  queue: [],
  close: (id) => set((state) => ({ queue: state.queue.filter((dialog) => dialog.id !== id) })),
}));

let lastId = 0;

/** Same arguments as Alert.alert. Without buttons there is just "OK". */
export function showDialog(title: string, message?: string, buttons: DialogButton[] = [{ text: 'OK' }]) {
  if (Platform.OS !== 'android') {
    Alert.alert(title, message, buttons);
    return;
  }
  lastId += 1;
  const dialog = { id: lastId, title, message, buttons };
  useDialogStore.setState((state) => ({ queue: [...state.queue, dialog] }));
}
