import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { loadCoverageSettings, updateFinancialAccount, type FinancialAccount } from '@/api/financial-accounts-api-client';
import { loadReviewMonths } from '@/api/monthly-review-api-client';
import { useAuthorizedClient } from '@/application/authorized-client';
import { useSpaces } from '@/application/spaces/provider';
import { SecondaryButton } from '@/components/buttons';
import { Screen, SupportingText } from '@/components/screen';
import { SpaceStatus } from '@/components/space-status';

import { AccountEditor, AccountSettingsRows } from '@/features/coverage/account-settings-rows';

export default function FinancialAccountsScreen() {
  const { active } = useSpaces();
  const router = useRouter();
  return active ? <FinancialAccounts key={active.id} spaceId={active.id} writable={active.status === 'active' && active.accessLevel === 'write'} />
    : <Screen title="Financial Accounts" onBack={router.back}><SupportingText>Select a Space first.</SupportingText></Screen>;
}

function FinancialAccounts({ spaceId, writable }: { spaceId: string; writable: boolean }) {
  const router = useRouter();
  const authorized = useAuthorizedClient();
  const [data, setData] = useState<Awaited<ReturnType<typeof loadCoverageSettings>> | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [version, reload] = useState(0);
  const [failed, setFailed] = useState(false);
  const [activeEdit, setEdit] = useState<FinancialAccount | null>(null);
  useFocusEffect(useCallback(() => {
    let live = true;
    void Promise.all([loadCoverageSettings(authorized, spaceId), loadReviewMonths(authorized, spaceId)])
      .then(([settings, options]) => { if (live && authorized.isCurrent()) { setData(settings); setFailed(false); setMonth(options.latestCompleteMonth ?? options.currentMonth); } })
      .catch(() => { if (live && authorized.isCurrent()) setFailed(true); });
    return () => { live = false; };
  }, [authorized, spaceId, version]));

  return <Screen title="Financial Accounts" onBack={router.back} headerAccessory={<SpaceStatus readOnly />}>
    {failed ? <><SupportingText>Financial Accounts could not be loaded.</SupportingText><SecondaryButton label="Retry" onPress={() => reload(value => value + 1)} /></> : null}
    {!data && !failed ? <SupportingText>Loading accounts…</SupportingText> : null}
    {data ? <AccountSettingsRows data={data}
      onCoverage={month ? () => router.push({ pathname: '/statement-coverage', params: { spaceId, month } }) : undefined}
      onEdit={writable ? setEdit : undefined}
      onImport={statementImportId => router.push({ pathname: '/statement-import/[statementImportId]', params: { statementImportId, sourceSpaceId: spaceId } })} /> : null}
    {activeEdit && writable ? <AccountEditor key={activeEdit.id} account={activeEdit} onDismiss={() => setEdit(null)}
      onSave={async body => { await updateFinancialAccount(authorized, spaceId, activeEdit.id, body); if (authorized.isCurrent()) reload(value => value + 1); }} /> : null}
  </Screen>;
}
