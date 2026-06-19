import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import DashboardShell from '@/components/DashboardShell';

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/');
  }

  // Fetch user profile to determine role and details
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (profileError || !profile) {
    // If user has auth but no profile, sign them out and redirect to login
    await supabase.auth.signOut();
    redirect('/');
  }

  return (
    <DashboardShell profile={profile}>
      {children}
    </DashboardShell>
  );
}
