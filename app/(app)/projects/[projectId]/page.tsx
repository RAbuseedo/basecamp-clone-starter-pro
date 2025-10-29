import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { ProjectDetail } from '@/components/feature/projects/project-detail';

interface PageProps {
  params: {
    projectId: string;
  };
}

export default async function ProjectPage({ params }: PageProps) {
  const { userId, orgId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  if (!orgId) {
    redirect('/select-org');
  }

  return <ProjectDetail projectId={params.projectId} />;
}