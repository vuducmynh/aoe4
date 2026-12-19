"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function ProfilesRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/?drawer=profile");
  }, [router]);
  return null;
}
