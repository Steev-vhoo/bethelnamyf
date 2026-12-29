import { redirect } from "next/navigation";

/** Members' listings now live on the Shop page. */
export default function Listings() {
  redirect("/office/shop");
}
