import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { MessagesPage } from '@/components/feature/messages/messages-page';

interface PageProps {
  params: {
    projectId: string;
  };
}

export default async function ProjectMessagesPage({ params }: PageProps) {
  const { userId, orgId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  if (!orgId) {
    redirect('/select-org');
  }

  return <MessagesPage projectId={params.projectId} />;
}