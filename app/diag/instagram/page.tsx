// PREVIEW-ONLY diagnostic page (branch preview/instagram-embed-test, never merged).
import { notFound } from "next/navigation";
import DiagClient from "./DiagClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Instagram embed test (preview only)", robots: { index: false, follow: false } };

export default function Page() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return <main className="wrap" style={{ padding: "24px 16px" }}><DiagClient /></main>;
}
