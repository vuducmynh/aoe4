import { redirect } from "next/navigation";

export default function ProfilesRedirectPage() {
  redirect("/?drawer=profile");
}
