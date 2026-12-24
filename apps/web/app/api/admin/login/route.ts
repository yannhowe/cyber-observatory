import { NextResponse } from "next/server";
import { COOKIE, credentialsMatch, sessionValue } from "@/lib/auth";

export async function POST(request: Request) {
  const form = await request.formData();
  const username = String(form.get("username") || "");
  const password = String(form.get("password") || "");
  if (!credentialsMatch(username, password)) {
    return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  }
  const response = NextResponse.redirect(new URL("/admin", request.url), 303);
  response.cookies.set(COOKIE, sessionValue(), { httpOnly: true, sameSite: "lax", path: "/", secure: false });
  return response;
}
