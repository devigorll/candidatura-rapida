import { cookies } from "next/headers";
import { COOKIE_SESSAO, opcoesCookie } from "@/lib/sessao";

export async function POST() {
  (await cookies()).set(COOKIE_SESSAO, "", opcoesCookie(0));
  return Response.json({ ok: true });
}
