import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { ProjectsContent } from '@/components/feature/projects/projects-content';

export default async function ProjectsPage() {
  const { userId, orgId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  if (!orgId) {
    redirect('/select-org');
  }

  return <ProjectsContent />;
}