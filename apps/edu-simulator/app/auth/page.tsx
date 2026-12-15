import { AuthPanel } from "@robotics/auth";
import Link from "next/link";

export default function AuthPage() {
  return (
    <>
      <h1>Account</h1>
      <p className="lead">
        Sign in to sync progress, submit assignments and join classroom sessions. RLS protects all
        data per organization.
      </p>
      <AuthPanel accent="#2563eb" />
      <p style={{ marginTop: "1.25rem", fontSize: "0.875rem" }}>
        <Link href="/">← Back to dashboard</Link>
      </p>
    </>
  );
}
