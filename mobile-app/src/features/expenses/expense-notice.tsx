import { InlineAlert } from '@/components/inline-alert';

export function ExpenseNotice({ title, message, warning = false }: { title: string; message: string; warning?: boolean }) {
  return <InlineAlert tone={warning ? 'warning' : 'error'} title={title} message={message} />;
}
