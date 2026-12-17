import { useRouter } from 'expo-router';

import { useSpaces } from '@/application/spaces/provider';
import { AddMenu } from '@/components/add-menu';

export default function AddScreen() {
  const router = useRouter();
  const { active } = useSpaces();
  return <AddMenu
    writable={active?.status === 'active' && active.accessLevel === 'write'}
    onDismiss={router.back}
    onExpense={() => router.push('/add-expense')}
    onImport={() => router.push('/import-statement')}
  />;
}
