import { permanentRedirect } from "next/navigation";

// Highlights live on the Watch page now. Old links still work.
export default function Page() { permanentRedirect("/watch#highlights"); }
