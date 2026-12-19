import { setLocale } from "@/i18n/generated";
import { Story } from "@/story/story";

export default async function Home() {
  return <Story locale={await setLocale()} />;
}
