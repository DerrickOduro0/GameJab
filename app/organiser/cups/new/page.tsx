import { createCup } from "@/app/actions/organiser";
import CupForm from "@/components/CupForm";
import Organiser from "@/components/Organiser";

import { requireOrganiser } from "@/lib/auth";

export default async function Page() {
  await requireOrganiser();
  return <Organiser title="New cup"><p>It stays hidden until you open sign-ups.</p><CupForm action={createCup} submit="Create cup" /></Organiser>;
}
