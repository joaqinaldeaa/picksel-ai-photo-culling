import { redirect } from "next/navigation";

/**
 * /app route — semua fungsi sudah dipindah ke /workspace.
 * Redirect langsung agar user tidak nyasar ke halaman perantara lama.
 */
export default function AppPage() {
  redirect("/workspace");
}
