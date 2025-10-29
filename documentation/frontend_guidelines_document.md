# Frontend Guideline Document

This document outlines the frontend setup, architecture, and best practices for building a Basecamp-style project management application using the Starter Pro kit. It’s written in everyday language to ensure clarity for developers and non-technical readers alike.

## Frontend Architecture

**Core Frameworks and Libraries**
- **Next.js 14 (App Router)**: Handles both server-rendered pages (for dashboards and data-driven views) and client-side interactivity. It offers built-in code splitting, nested routing, and server components.
- **TypeScript**: Provides type safety across UI components, API calls, and utility functions, reducing runtime errors.
- **Clerk**: Manages multi-tenant authentication and user sessions. Each company (tenant) has its own isolated workspace.
- **Supabase**: Acts as the backend-as-a-service. Its PostgreSQL database stores projects, to-dos, messages, and files. Real-time subscriptions power live updates.
- **TanStack React Query**: Fetches, caches, and updates data from Supabase, keeping UI state in sync with the backend.
- **shadcn/ui + Tailwind CSS**: Provides a ready-to-use, accessible component library (buttons, dialogs, forms) built with Tailwind’s utility classes.
- **Stripe**: Processes subscriptions and payments via serverless webhooks.
- **OpenAI**: A placeholder integration for future AI-powered features like project summaries or smart suggestions.

**How It Supports Scalability, Maintainability, and Performance**
- **Serverless-First Approach**: Next.js app router and Vercel (or similar) edge functions auto-scale with user demand.
- **Component-Based Design**: Modular React components live in a `components/` folder, promoting reuse and easier maintenance.
- **Row-Level Security**: Supabase ensures data isolation between tenants, a must for multi-tenant apps.
- **Type Safety**: Catch errors at build time, making the codebase more robust as it grows.
- **Data Caching**: React Query reduces redundant network requests and keeps the UI snappy.

## Design Principles

Our UI development is guided by these key ideas:

1. **Usability**: Interfaces are intuitive—forms validate in real time, buttons have clear labels, and key actions follow predictable patterns.
2. **Accessibility**: We use semantic HTML (buttons, headings, lists) and ARIA attributes. Color contrast and keyboard navigation are tested to meet WCAG standards.
3. **Responsiveness**: Layouts adapt from mobile to desktop using Tailwind’s responsive utilities (`sm:`, `md:`, `lg:`). Navigation transforms into a hamburger menu on small screens.
4. **Consistency**: A shared design system (colors, typography, spacing) makes the app feel cohesive. shadcn/ui components ensure uniform behavior.
5. **Performance-First**: Lazy loading and code splitting ensure that users only download what they need, improving perceived speed.

## Styling and Theming

### Approach and Tools
- **Tailwind CSS**: A utility-first framework for rapid, consistent styling. All custom styles live in `tailwind.config.js`.
- **No Traditional CSS Files**: We avoid global CSS and instead compose styles via Tailwind classes.
- **Theming**: Define colors, font sizes, and spacing scales in `tailwind.config.js`. Toggle dark/light modes by adding a `dark` class at the root.

### Visual Style
- **Overall Style**: Modern, flat design with subtle shadows to separate cards and dialogs.
- **Glassmorphism Accents**: Semi-transparent overlays for modals and side panels.

### Color Palette
- **Primary**: #3B82F6 (Blue 500)
- **Secondary**: #10B981 (Green 500)
- **Accent**: #F97316 (Orange 500)
- **Neutral Light**: #F3F4F6 (Gray 100)
- **Neutral Dark**: #6B7280 (Gray 500) and #111827 (Gray 900)
- **White**: #FFFFFF
- **Black**: #000000

### Typography
- **Font Family**: `Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`
- **Headings**: Bold, ranging from 1.5rem (h1) to 1rem (h4).
- **Body Text**: 1rem with 1.5 line height for readability.

## Component Structure

**Folder Organization**
```
/app
  /layout.tsx
  /page.tsx
  /projects/[id]/
/components
  /ui             # shadcn/ui overrides & extensions
  /common         # reusable building blocks (ProjectCard, TodoItem)
/lib              # API clients (supabase, stripe)
/utils            # Helpers and business logic
/types            # Auto-generated Supabase types
/supabase         # Database migrations and RLS policies
```

**Key Points**
- **Atomic Components**: Break UI into smallest pieces (buttons, inputs), then compose into organisms (forms, cards).
- **Naming Conventions**: `ComponentName.tsx` with a matching stylesheet or hook if needed.
- **Reusability**: Each component is self-contained, with props defining its behavior.
- **Separation of Concerns**: UI logic stays in components, data fetching in React Query hooks under `utils/` or `lib/`.

## State Management

**React Query**
- **Queries**: `useQuery` for fetching lists (projects, to-dos) or single items.
- **Mutations**: `useMutation` for create/update/delete operations (new project, toggle todo).
- **Cache Invalidation**: After a mutation, invalidate related queries so UI updates automatically.

**Auth State**
- Clerk’s Provider wraps the app in `app/layout.tsx`, exposing `useUser()` to get the current user and tenancy.

**Local UI State**
- For purely visual concerns (open/closed modals, form drafts), use React’s `useState` or `useReducer` within components.

## Routing and Navigation

**Folder-Based Routing**
- Next.js App Router: Each folder under `app/` corresponds to a route.
- Dynamic Routes: `app/projects/[projectId]/page.tsx` for project detail.
- Nested Layouts: `app/projects/layout.tsx` shares a sidebar and breadcrumb across all project views.

**Links and Navigation**
- Use Next.js `<Link>` for client-side transitions.
- Programmatic routing with `useRouter()` for redirects after login or form submissions.

## Performance Optimization

1. **Server Components**: Offload data fetching to the server for initial page loads.
2. **Code Splitting & Lazy Loading**: Dynamic import of heavy components (e.g., rich text editors).
3. **Image Optimization**: Next.js `<Image>` automatically resizes and compresses visuals.
4. **CSS Purging**: Tailwind removes unused classes in production builds.
5. **Caching**: React Query caches data for a configurable time, reducing network calls.
6. **Edge Deployment**: Host serverless functions at the edge for low latency worldwide.

## Testing and Quality Assurance

**Unit Tests**
- **Jest** + **React Testing Library**: Test individual components and hooks. Mock Supabase and Clerk clients.

**Integration Tests**
- Test critical flows (login, create project, add todo) by mounting multiple components together.

**End-to-End (E2E) Tests**
- **Cypress**: Simulate real user interactions in a headless browser. Cover sign-up, project creation, real-time updates.

**CI/CD Integration**
- Run all tests on each pull request. Block merges on failing tests or code coverage below 80%.

## Conclusion and Overall Frontend Summary

This frontend setup combines modern tools—Next.js 14, TypeScript, Tailwind, Clerk, Supabase, and React Query—to deliver a scalable, maintainable, and performant Basecamp clone. Our component-driven approach, backed by strong design principles (usability, accessibility, responsiveness), ensures a consistent and intuitive user experience. Performance optimizations, automated testing, and serverless deployment strategies round out a robust foundation, letting you focus on building rich project-management features rather than reinventing infrastructure.