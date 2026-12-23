// Shows once a message from the team (after a report): for now "your photo was removed".
// The notice comes from the server (my_notice) when the session starts; once shown it is
// dismissed on the server too, so it doesn't come back.

import { useEffect } from 'react';


import { useT } from '@/i18n';
import { showDialog } from '@/services/dialog';
import { dismissNotice } from '@/services/safety';
import { useAccountStore } from '@/store/accountStore';

export function ModerationNotice() {
  const t = useT();
  const notice = useAccountStore((state) => state.notice);
  const ready = useAccountStore((state) => state.status === 'ready');

  useEffect(() => {
    if (!notice || !ready) {
      return;
    }
    useAccountStore.getState().setNotice(null);
    showDialog(t.safety.photoRemovedTitle, t.safety.photoRemovedMessage, [
      { text: t.safety.understood, onPress: () => dismissNotice().catch(() => undefined) },
    ]);
  }, [notice, ready, t]);

  return null;
}
