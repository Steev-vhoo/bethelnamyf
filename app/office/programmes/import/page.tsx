import { CalendarImport } from "@/components/calendar-import";
import { Office } from "@/components/office";
import { Back, type Search } from "@/components/ui";
import { today } from "@/lib/format";
import { requireExecutive } from "@/lib/session";

export const metadata = { title: "Import a calendar" };

export default async function Import({ searchParams }: { searchParams: Search }) {
  await requireExecutive();
  const [year, month] = today().split("-").map(Number);
  return (
    <Office title="Import a calendar" intro="Add a whole year of programmes from the calendar Sheet." current="/office/programmes" search={searchParams} action={<Back href="/office/programmes">All programmes</Back>}>
      <CalendarImport year={month > 9 ? year + 1 : year} />
    </Office>
  );
}
