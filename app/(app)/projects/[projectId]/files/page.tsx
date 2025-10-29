import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { FilesPage } from '@/components/feature/files/files-page';

interface PageProps {
  params: {
    projectId: string;
  };
}

export default async function ProjectFilesPage({ params }: PageProps) {
  const { userId, orgId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  if (!orgId) {
    redirect('/select-org');
  }

  return <FilesPage projectId={params.projectId} />;
}