// Asks for confirmation, then blocks a user (services/safety.ts) and refreshes the friend
// counts. Used on the friend profile, on incoming requests and after a report.



import { accountProblem } from '@/domain/account';
import { refreshFriendCounts } from '@/hooks/useAccountSession';
import { useT } from '@/i18n';
import { showDialog } from '@/services/dialog';
import { blockUser } from '@/services/safety';

export function useBlockUser() {
  const t = useT();

  /** onBlocked runs only after the block has been saved on the server. */
  return (userId: string, nickname: string, onBlocked?: () => void) => {
    showDialog(t.safety.blockConfirm(nickname), t.safety.blockMessage, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.safety.block,
        style: 'destructive',
        onPress: async () => {
          try {
            await blockUser(userId);
            refreshFriendCounts();
            onBlocked?.();
          } catch (error) {
            showDialog(t.account.problems[accountProblem(error)]);
          }
        },
      },
    ]);
  };
}
