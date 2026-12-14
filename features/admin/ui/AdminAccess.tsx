import { cookies } from 'next/headers';
import { ADMIN_SESSION_COOKIE, hasAdminSession } from '@/lib/admin-auth';
import { AdminLoginForm } from './AdminLoginForm';

export async function adminSignedIn() {
  return hasAdminSession((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
}

export function AdminSignIn() {
  return (
    <section className="mx-auto my-12 max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-bold">Eazitool admin</h1>
      <p className="mt-2 text-sm text-slate-600">Sign in to view site activity, moderate jobs and read feedback.</p>
      <AdminLoginForm />
    </section>
  );
}
