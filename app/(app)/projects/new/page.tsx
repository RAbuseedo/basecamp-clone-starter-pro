import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { NewProjectForm } from '@/components/feature/projects/new-project-form';

export default async function NewProjectPage() {
  const { userId, orgId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  if (!orgId) {
    redirect('/select-org');
  }

  return <NewProjectForm />;
}