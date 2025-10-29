# Backend Structure Document

This document outlines the backend setup for your Basecamp clone, built with the "Starter Pro" kit. It explains how each part works, why it was chosen, and how everything fits together to create a scalable, secure, and maintainable project management tool.

## 1. Backend Architecture

### Overview
- We use a **serverless-first** approach with Next.js 14, running API routes and server-side rendering on Vercel.
- Business logic (project creation, task updates, messaging) is implemented as Next.js API handlers or Server Actions.
- Authentication is handled by **Clerk**, which abstracts user and session management into easy-to-use providers.
- Data storage and real-time features come from **Supabase** (PostgreSQL + real-time subscriptions).
- Billing and subscription logic run through **Stripe**, with webhook listeners in our API.

### Design Patterns & Frameworks
- **Provider Pattern**: Global React providers for authentication (Clerk) and data fetching (TanStack Query) make state available throughout the app.
- **Component-Driven Development**: Reusable UI components (via shadcn/ui and Tailwind) keep the frontend clean; API handlers are similarly organized by feature.
- **Row-Level Security (RLS)**: Supabase RLS policies enforce data isolation for multi-tenancy.
- **Serverless Functions**: Stateless API routes scale automatically with demand.

### Scalability, Maintainability, Performance
- **Scalability**: Serverless functions auto-scale. Supabase’s cloud database scales vertically and horizontally. Stripe handles payment throughput.
- **Maintainability**: TypeScript across the stack ensures consistency. Clear folder structure (`app/`, `lib/`, `supabase/migrations/`) keeps features organized.
- **Performance**: Next.js offers edge rendering and caching. TanStack Query caches API results on the client. Supabase real-time subscriptions minimize polling.

## 2. Database Management

### Technologies
- **Database Type**: Relational (SQL)
- **Database System**: PostgreSQL via Supabase

### Data Handling
- **Row-Level Security (RLS)**: Supabase enforces rules so one company can’t see another’s data.
- **Migrations**: All schema changes happen through versioned SQL migration files in `supabase/migrations/`.
- **Real-Time Updates**: Clients subscribe to database changes (INSERT, UPDATE, DELETE) to get instant UI updates.
- **Backups & Snapshots**: Supabase automatically handles daily backups, and snapshots can be created on demand.

## 3. Database Schema

Below is a simplified, human-friendly outline of the main tables. A more detailed SQL version follows.

Workspaces (teams)  
- id, name, created_at

Users  
- id, email, name, profile_image, created_at

Projects  
- id, workspace_id, title, description, created_at

To-Do Lists  
- id, project_id, title, created_at

To-Dos  
- id, todo_list_id, title, description, completed, assigned_to (user_id), due_date, created_at

Messages  
- id, project_id, user_id, content, created_at

Comments  
- id, message_id, user_id, content, created_at

User-Project Membership  
- user_id, project_id, role (owner, admin, member)

Chat Messages  
- id, project_id, user_id, content, created_at

Subscriptions  
- id, workspace_id, stripe_subscription_id, status, current_period_end

**SQL (PostgreSQL) Schema Excerpt**

```sql
-- Workspaces
CREATE TABLE workspaces (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Users
CREATE TABLE users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  profile_image TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Projects
CREATE TABLE projects (
  id UUID PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id),
  title TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- To-Do Lists
CREATE TABLE todo_lists (
  id UUID PRIMARY KEY,
  project_id UUID REFERENCES projects(id),
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- To-Dos
CREATE TABLE todos (
  id UUID PRIMARY KEY,
  todo_list_id UUID REFERENCES todo_lists(id),
  title TEXT NOT NULL,
  description TEXT,
  completed BOOLEAN DEFAULT FALSE,
  assigned_to UUID REFERENCES users(id),
  due_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Messages
CREATE TABLE messages (
  id UUID PRIMARY KEY,
  project_id UUID REFERENCES projects(id),
  user_id UUID REFERENCES users(id),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Comments
CREATE TABLE comments (
  id UUID PRIMARY KEY,
  message_id UUID REFERENCES messages(id),
  user_id UUID REFERENCES users(id),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Memberships
CREATE TABLE user_projects (
  user_id UUID REFERENCES users(id),
  project_id UUID REFERENCES projects(id),
  role TEXT CHECK(role IN ('owner','admin','member')),
  PRIMARY KEY (user_id, project_id)
);

-- Subscriptions
CREATE TABLE subscriptions (
  id UUID PRIMARY KEY,
  workspace_id UUID REFERENCES workspaces(id),
  stripe_subscription_id TEXT NOT NULL,
  status TEXT,
  current_period_end TIMESTAMPTZ
);
```

## 4. API Design and Endpoints

### RESTful Approach
We use Next.js API routes under `app/api/` for all backend interactions.

### Key Endpoints
- **/api/auth/** (provided by Clerk)  
  - Handles sign-up, sign-in, session refresh.

- **/api/projects**  
  - `GET /api/projects` → List all projects for the current user’s workspace
  - `POST /api/projects` → Create a new project

- **/api/projects/[id]/todos**  
  - `GET` → Fetch all to-dos under a specific project
  - `POST` → Create a new to-do
  - `PATCH /[todoId]` → Update to-do status or content

- **/api/projects/[id]/messages**  
  - `GET` → Fetch chat messages
  - `POST` → Post a new message

- **/api/webhooks/stripe**  
  - `POST /api/webhooks/stripe` → Handle subscription events from Stripe

- **Real-Time**  
  - Clients subscribe to Supabase real-time channels; no extra endpoints needed.

## 5. Hosting Solutions

- **Frontend & API**: Deployed on **Vercel** as serverless functions.
  - Benefits: Automatic scaling, global edge network, built-in CDN, zero server management.

- **Database & Auth**: Hosted on **Supabase Cloud**.
  - Benefits: Managed PostgreSQL, RLS policies, automatic backups, real-time subscriptions.

- **Payments**: Handled by **Stripe** (SaaS billing platform).
  - Benefits: PCI compliance, webhooks for event-driven billing actions.

## 6. Infrastructure Components

- **Edge CDN** (Vercel): Caches static assets and SSR pages at the edge for low latency.
- **Load Balancer**: Vercel’s internal load balancing for API routes.
- **Caching**:
  - **Client-Side**: TanStack Query caches API responses.
  - **Server-Side**: Next.js ISR (Incremental Static Regeneration) for marketing pages.
- **Real-Time Layer**: Supabase real-time subscriptions push updates to clients instantly.

## 7. Security Measures

- **Authentication**: Clerk issues secure JWTs and manages sessions.
- **Authorization**: Supabase RLS policies enforce row-level access based on `workspace_id` and user role.
- **Encryption**:
  - In transit: HTTPS everywhere (Vercel and Supabase enforce TLS).
  - At rest: Supabase encrypts database storage.
- **Webhooks**: Stripe webhooks are validated by checking signature headers.
- **Data Validation**: API handlers validate inputs against TypeScript types and database constraints.

## 8. Monitoring and Maintenance

- **Logging & Alerts**:
  - Vercel dashboard for function invocations and errors.
  - Supabase logs for database queries and RLS policy failures.
  - Stripe dashboard for billing events and webhook statuses.
- **Performance Monitoring**:
  - Vercel Analytics for response times and bandwidth.
  - Supabase monitoring for query performance and real-time subscription health.
- **Maintenance Practices**:
  - **Schema Migrations**: Version-controlled SQL files run in CI/CD pipelines.
  - **Dependency Updates**: Regular `npm` updates via dependabot.
  - **Backups**: Supabase automatic backups; manual snapshots before major schema changes.

## 9. Conclusion and Overall Backend Summary

This backend setup provides a solid, production-ready foundation for a multi-tenant project management tool:

- **Serverless & Scalable**: Vercel + Supabase auto-scale with demand.
- **Secure & Isolated**: Clerk and Supabase RLS protect user data.
- **Real-Time Collaboration**: Instant updates via Supabase subscriptions.
- **Modular & Maintainable**: Clear folder structure, TypeScript, and component-driven patterns.
- **Business-Ready**: Stripe integration for billing, built-in backups, and monitoring.

With this architecture in place, you can focus on building the unique features that will make your Basecamp clone stand out.