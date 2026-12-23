"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

const LoginForm = dynamic(() => import("@/components/auth/login-form").then((mod) => mod.LoginForm), {
  ssr: false,
  loading: () => (
    <div className="flex h-dvh items-center justify-center overflow-hidden bg-gradient-to-br from-[#EAF3FF] via-[#F4F0FF] to-[#E9E0FF]">
      <Loader2 className="h-8 w-8 animate-spin text-[#1E3A8A]" />
    </div>
  ),
});

export default function LoginPage() {
  return <LoginForm />;
}
