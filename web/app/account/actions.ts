"use server";
import { redirect } from "next/navigation";
import { destroySession } from "@/lib/sessions";

export async function logout() {
  await destroySession();
  redirect("/login");
}