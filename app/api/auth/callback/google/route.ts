import { auth } from "@/lib/auth";

// Where Google sends people back to. The library's other addresses are left
// closed on purpose: our own forms in app/actions.ts have the limits.
export const GET = (request: Request) => auth.handler(request);
