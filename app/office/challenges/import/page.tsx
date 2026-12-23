import { BankImport } from "@/components/bank-import";
import { Office } from "@/components/office";
import { Back, type Search } from "@/components/ui";
import { rows } from "@/lib/db";
import { requireExecutive } from "@/lib/session";

export const metadata = { title: "Add a bank of challenges" };

export default async function ImportBank({ searchParams }: { searchParams: Search }) {
  await requireExecutive();
  const here = await rows<{ k: string }>`select extract(year from starts_on)::int || lower(title) as k from challenges`;
  return (
    <Office title="Add a bank of challenges" intro="Add many readings and quizzes at once, from a file." current="/office/challenges" search={searchParams} action={<Back href="/office/challenges">All challenges</Back>}>
      <BankImport here={here.map((x) => x.k)} />
    </Office>
  );
}
