import { notFound } from "next/navigation";
import { setLocale } from "@/i18n/generated";
import { HANDLE } from "@/lib/year";
import { Story } from "@/story/story";

/** The same story as `/`, already with somebody's handle in the address. */
export default async function Year({ params }: PageProps<"/[handle]">) {
  if (!HANDLE.test((await params).handle)) notFound();
  return <Story locale={await setLocale()} />;
}
