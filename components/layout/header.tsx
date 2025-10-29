'use client';

import { useAuth, useUser, useOrganization } from '@clerk/nextjs';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  OrganizationSwitcher,
  UserButton
} from '@clerk/nextjs';
import { Bell, Search, Settings } from 'lucide-react';
import { Input } from '@/components/ui/input';

export function Header() {
  const { user } = useUser();
  const { organization } = useOrganization();

  return (
    <header className="border-b bg-white px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4 flex-1">
          {/* Search Bar */}
          <div className="relative max-w-md flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="Search projects, tasks, or people..."
              className="pl-10"
            />
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {/* Organization Switcher */}
          <OrganizationSwitcher
            appearance={{
              elements: {
                rootBox: "flex items-center",
                organizationSwitcherTrigger: "px-4 py-2 rounded-md border hover:bg-gray-50 transition-colors",
                organizationSwitcherTriggerIcon: "hidden",
                organizationSwitcherTriggerText: "font-medium",
              },
            }}
          />

          {/* Notifications */}
          <Button variant="ghost" size="icon">
            <Bell className="h-5 w-5" />
          </Button>

          {/* User Menu */}
          <UserButton
            appearance={{
              elements: {
                avatarBox: "h-8 w-8",
              },
            }}
          />
        </div>
      </div>

      {/* Organization Name Bar */}
      {organization && (
        <div className="mt-4">
          <h1 className="text-xl font-semibold text-gray-900">
            {organization.name}
          </h1>
        </div>
      )}
    </header>
  );
}