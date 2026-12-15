import { AuthPanel } from "@robotics/auth";
import Link from "next/link";

export default function AuthPage() {
  return (
    <>
      <h1>Account</h1>
      <p className="lead">
        Sign in for project workspaces, hardware authorization and research runs. All access is
        org-scoped through Row Level Security.
      </p>
      <AuthPanel accent="#0d9488" />
      <p style={{ marginTop: "1.25rem", fontSize: "0.875rem" }}>
        <Link href="/">← Back to workspace</Link>
      </p>
    </>
  );
}
