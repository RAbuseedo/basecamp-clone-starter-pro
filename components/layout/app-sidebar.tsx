'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  LayoutDashboard,
  FolderOpen,
  CheckSquare,
  MessageSquare,
  FileText,
  Users,
  Settings,
  Plus,
  ChevronDown,
} from 'lucide-react';
import { useState } from 'react';

interface NavItem {
  title: string;
  href?: string;
  icon: React.ElementType;
  children?: NavItem[];
}

const navItems: NavItem[] = [
  {
    title: 'Dashboard',
    href: '/app',
    icon: LayoutDashboard,
  },
  {
    title: 'Projects',
    href: '/app/projects',
    icon: FolderOpen,
  },
  {
    title: 'Tasks',
    href: '/app/tasks',
    icon: CheckSquare,
  },
  {
    title: 'Messages',
    href: '/app/messages',
    icon: MessageSquare,
  },
  {
    title: 'Files',
    href: '/app/files',
    icon: FileText,
  },
  {
    title: 'Team',
    href: '/app/team',
    icon: Users,
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const [expandedItems, setExpandedItems] = useState<string[]>([]);

  const toggleExpanded = (title: string) => {
    setExpandedItems(prev =>
      prev.includes(title)
        ? prev.filter(item => item !== title)
        : [...prev, title]
    );
  };

  const isActive = (href: string) => {
    if (href === '/app') {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  return (
    <div className="w-64 bg-white border-r flex flex-col">
      {/* Logo */}
      <div className="p-6 border-b">
        <Link href="/app" className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <LayoutDashboard className="h-5 w-5 text-white" />
          </div>
          <span className="text-xl font-bold text-gray-900">Basecamp</span>
        </Link>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-2">
          {navItems.map((item) => (
            <div key={item.title}>
              {item.children ? (
                <div>
                  <Button
                    variant="ghost"
                    className={cn(
                      "w-full justify-between",
                      expandedItems.includes(item.title) && "bg-gray-100"
                    )}
                    onClick={() => toggleExpanded(item.title)}
                  >
                    <div className="flex items-center space-x-3">
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </div>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 transition-transform",
                        expandedItems.includes(item.title) && "rotate-180"
                      )}
                    />
                  </Button>
                  {expandedItems.includes(item.title) && (
                    <div className="ml-4 mt-2 space-y-1">
                      {item.children.map((child) => (
                        <Button
                          key={child.title}
                          variant="ghost"
                          className={cn(
                            "w-full justify-start",
                            isActive(child.href!) && "bg-gray-100"
                          )}
                          asChild
                        >
                          <Link href={child.href!}>
                            <child.icon className="h-4 w-4 mr-3" />
                            {child.title}
                          </Link>
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <Button
                  variant="ghost"
                  className={cn(
                    "w-full justify-start",
                    isActive(item.href!) && "bg-gray-100"
                  )}
                  asChild
                >
                  <Link href={item.href!}>
                    <item.icon className="h-4 w-4 mr-3" />
                    {item.title}
                  </Link>
                </Button>
              )}
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Quick Actions */}
      <div className="p-4 border-t space-y-2">
        <Button className="w-full" asChild>
          <Link href="/app/projects/new">
            <Plus className="h-4 w-4 mr-2" />
            New Project
          </Link>
        </Button>

        <Button variant="outline" className="w-full" asChild>
          <Link href="/app/settings">
            <Settings className="h-4 w-4 mr-2" />
            Settings
          </Link>
        </Button>
      </div>
    </div>
  );
}