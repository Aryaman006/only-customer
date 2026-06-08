import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static, _next/image (Next internals)
     * - favicon / icons / manifest / sw.js / opengraph image
     * - /api/* (route handlers manage their own auth)
     */
    "/((?!_next/static|_next/image|favicon\\.png|icon-.*\\.png|opengraph\\.jpg|manifest\\.webmanifest|sw\\.js|robots\\.txt|api/).*)",
  ],
};
