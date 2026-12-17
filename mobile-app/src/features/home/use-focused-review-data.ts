import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

export function useFocusedReviewData<T>(load: () => Promise<T>, isCurrent: () => boolean) {
  const [value, setValue] = useState<T>();
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const [request, setRequest] = useState(0);
  const refresh = () => setRequest(current => current + 1);
  useFocusEffect(useCallback(() => {
    let live = true;
    setRefreshing(true);
    void load().then(result => {
      if (!live || !isCurrent()) return;
      setValue(result);
      setFailed(false);
      setRefreshing(false);
    }, () => {
      if (!live || !isCurrent()) return;
      setValue(undefined);
      setFailed(true);
      setRefreshing(false);
    });
    return () => { live = false; };
  }, [load, isCurrent, request]));
  return { value, failed, refreshing, refresh };
}
