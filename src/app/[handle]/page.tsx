import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setLocale, t } from "@/i18n/generated";
import { HANDLE } from "@/lib/year";
import { Story } from "@/story/story";

/** What a pasted link shows. The page never reads the year: the image does, and
 *  the CDN keeps it. */
export async function generateMetadata({
  params,
}: PageProps<"/[handle]">): Promise<Metadata> {
  const locale = await setLocale();
  const { handle } = await params;
  const title = t.share.link.title({ handle });
  const { description } = t.share.link;
  const image = {
    url: `/api/card/${handle.toLowerCase()}${locale === "pt" ? "?pt" : ""}`,
    width: 1200,
    height: 630,
    alt: title,
  };
  return {
    title,
    description,
    openGraph: { title, description, images: [image] },
    twitter: { card: "summary_large_image" },
  };
}

/** The same story as `/`, already with somebody's handle in the address. Back
 *  from signing in, it is their own, told with everything. */
export default async function Year({
  params,
  searchParams,
}: PageProps<"/[handle]">) {
  if (!HANDLE.test((await params).handle)) notFound();
  return (
    <Story locale={await setLocale()} signed={"mine" in (await searchParams)} />
  );
}
