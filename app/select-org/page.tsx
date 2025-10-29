import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { OrganizationSelection } from '@/components/auth/organization-selection';

export default async function SelectOrganizationPage() {
  const { userId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  return <OrganizationSelection />;
}