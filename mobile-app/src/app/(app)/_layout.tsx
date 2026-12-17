import { Stack } from 'expo-router/stack';

import { SpacesProvider } from '@/application/spaces/provider';

export default function SignedInLayout() {
  return (
    <SpacesProvider>
      <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="add"
          options={{
            presentation: 'transparentModal',
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
        <Stack.Screen name="import-statement" />
        <Stack.Screen name="add-expense" />
        <Stack.Screen name="category-editor" />
        <Stack.Screen name="sharing" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="annual-report" />
        <Stack.Screen name="edit-profile" />
        <Stack.Screen name="account-settings" />
        <Stack.Screen name="financial-accounts" />
        <Stack.Screen name="statement-coverage" />
        <Stack.Screen name="statement-import-history" />
        <Stack.Screen name="statement-import/[statementImportId]" />
        <Stack.Screen name="statement-import-expenses" />
        <Stack.Screen name="home-expenses" />
        <Stack.Screen name="review-findings" />
        <Stack.Screen name="spending-habits" />
        <Stack.Screen name="category-investigation" />
      </Stack>
    </SpacesProvider>
  );
}
