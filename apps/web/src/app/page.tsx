import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export default async function RootPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get('lm_token')?.value || cookieStore.get('access_token')?.value;
  const role = cookieStore.get('lm_role')?.value?.toUpperCase();

  if (!token) {
    redirect('/login');
  }

  if (role === 'ADMIN' || role === 'SUPERADMIN') {
    redirect('/admin');
  }

  redirect('/dashboard');
}
