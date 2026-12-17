import { useRouter, type Href } from "expo-router";
import { ExpenseBrowse } from "@/features/expenses/browse-view";
import { useExpenseBrowse } from "@/features/expenses/use-expense-browse";
import { ReviewHeader } from "@/components/review-header";

export default function ExpensesScreen() {
  const router = useRouter();
  const controller = useExpenseBrowse();
  return (
    <ExpenseBrowse
      controller={controller}
      spaceStatus={<ReviewHeader compact />}
      onOpenExpense={(expenseId) =>
        router.push({ pathname: "/expense/[expenseId]", params: { expenseId } })
      }
      onOpenOtherList={() => router.push("/deleted-expenses" as Href)}
    />
  );
}
