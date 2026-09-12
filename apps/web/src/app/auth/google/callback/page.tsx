"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { apiPublic } from "@/lib/api";
import { getPostLoginRedirectPath } from "@/lib/post-login-redirect";

function GoogleCallbackContent() {
  const searchParams = useSearchParams();
  const [message, setMessage] = useState("Connexion en cours...");

  useEffect(() => {
    const code = searchParams.get("code");
    if (!code) {
      setMessage("Connexion Google échouée.");
      return;
    }

    apiPublic("/auth/oauth/exchange", { method: "POST", body: JSON.stringify({ code }) })
      .then(async ({ accessToken, refreshToken, needsCguAcceptance }) => {
        await fetch("/api/session", { method: "POST", body: JSON.stringify({ accessToken, refreshToken }) });
        if (needsCguAcceptance) {
          await fetch("/api/proxy/agreements/accept", {
            method: "POST",
            body: JSON.stringify({ type: "CGU" }),
          });
        }
        window.location.href = await getPostLoginRedirectPath();
      })
      .catch(() => setMessage("Une erreur est survenue."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <Alert>{message}</Alert>;
}

export default function GoogleCallbackPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <Card>
        <Suspense fallback={<Alert>Connexion en cours...</Alert>}>
          <GoogleCallbackContent />
        </Suspense>
      </Card>
    </main>
  );
}
