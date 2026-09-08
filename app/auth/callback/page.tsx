"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "../../../lib/supabase";

function AuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const role = searchParams.get("role");

  useEffect(() => {
    const redirectForRole = () => {
      router.replace(role === "coach" ? "/" : "/parent");
    };

    supabase.auth.getUser().then(({ data }) => {
      if (data.user) redirectForRole();
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session?.user) redirectForRole();
      }
    );

    return () => subscription.subscription.unsubscribe();
  }, [role, router]);

  return (
    <div className="stage">
      <div className="phone">
        <div className="phone-body">
          <div className="card">
            <p>Signing you in…</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={null}>
      <AuthCallbackInner />
    </Suspense>
  );
}
