"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { AuthShell } from "@/components/auth-shell";
import { apiPublic, ApiError } from "@/lib/api";
import { getPostLoginRedirectPath } from "@/lib/post-login-redirect";

function VerificationEmailContent() {
  const params = useSearchParams();
  const token = params.get("token");
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Vérification en cours...");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Lien de vérification invalide.");
      return;
    }
    apiPublic("/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) })
      .then(async (result) => {
        if (result.fullyVerified) {
          await fetch("/api/session", {
            method: "POST",
            body: JSON.stringify({
              accessToken: result.accessToken,
              refreshToken: result.refreshToken,
            }),
          });
          setStatus("success");
          setMessage("Email vérifié ! Redirection...");
          getPostLoginRedirectPath().then((path) => setTimeout(() => (window.location.href = path), 1500));
        } else {
          setStatus("success");
          setMessage(result.message);
        }
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err instanceof ApiError ? err.message : "Une erreur est survenue.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <AuthShell title="Vérification de l'email" subtitle="">
      <Alert variant={status === "error" ? "danger" : "success"}>{message}</Alert>
      {status === "error" && (
        <Link href="/connexion" className="mt-4 block text-center text-sm font-semibold text-brand-600">
          Retour à la connexion
        </Link>
      )}
    </AuthShell>
  );
}

export default function VerificationEmailPage() {
  return (
    <Suspense>
      <VerificationEmailContent />
    </Suspense>
  );
}
