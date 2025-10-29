import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { TodosPage } from '@/components/feature/todos/todos-page';

interface PageProps {
  params: {
    projectId: string;
  };
}

export default async function ProjectTodosPage({ params }: PageProps) {
  const { userId, orgId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  if (!orgId) {
    redirect('/select-org');
  }

  return <TodosPage projectId={params.projectId} />;
}