# Kanban Flow — Role-Based Project Management

A full-featured Kanban board application with role-based access control (RBAC), built with React, Vite, Tailwind CSS, and Firebase.

## 🌐 Live Demo

**URL:** https://engineer-workspace.github.io/kanban/

## ✨ Features

- **Multiple Boards** — Create and manage multiple Kanban boards with team members
- **Drag & Drop** — Smooth drag-and-drop task management with `@dnd-kit`
- **Subtasks** — Break tasks into smaller, trackable steps
- **Labels & Colors** — Categorize tasks with custom colored labels
- **Due Dates** — Track deadlines with overdue/due-soon highlighting
- **Search & Filter** — Filter tasks by assignee, priority, and labels
- **User Authentication** — Email/password auth with Firebase
- **Role-Based Access Control** — 5-tier hierarchy with granular permissions
- **Admin Approval System** — Users sign up → Admin approves → Role assigned
- **Dark Mode** — Toggle between light and dark themes
- **Real-time Sync** — All changes sync instantly via Firestore

## 🔐 Role-Based Access Control (RBAC)

### Role Hierarchy

| Level | Role | Description |
|-------|------|-------------|
| 5 | Administrator | Full access — can manage anyone's tasks and all users |
| 4 | Project Manager | Can manage tasks created by TL, TC, TM + own tasks |
| 3 | Team Lead | Can manage tasks created by TC, TM + own tasks |
| 2 | Team Coordinator | Can manage tasks created by TM + own tasks |
| 1 | Team Member | Can manage own tasks only |

### Key Rules

1. **Everyone sees all tasks** (shared board visibility)
2. **Edit/Delete** — Based on the **creator's role** (not assignee)
3. **Drag & Drop** — Assignee can drag tasks (status update) but cannot edit details
4. **Same-role peers** — Can only manage their own tasks (except Admin = universal)
5. **Task assignment** — Users can only assign tasks to themselves or lower roles

### Permission Matrix

| Logged-in User ↓ \ Task Creator → | Admin | PM | TL | TC | TM |
|:---|:---:|:---:|:---:|:---:|:---:|
| **Administrator** | ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ Full |
| **Project Manager** | ❌ | ✅ Own | ✅ Full | ✅ Full | ✅ Full |
| **Team Lead** | ❌ | ❌ | ✅ Own | ✅ Full | ✅ Full |
| **Team Coordinator** | ❌ | ❌ | ❌ | ✅ Own | ✅ Full |
| **Team Member** | ❌ | ❌ | ❌ | ❌ | ✅ Own |

## 🛠️ Tech Stack

- **Frontend:** React 19 + Vite 8
- **Styling:** Tailwind CSS v4
- **Backend:** Firebase (Auth + Firestore)
- **Drag & Drop:** @dnd-kit
- **Icons:** Lucide React
- **Routing:** React Router v7 (HashRouter for GitHub Pages)
- **Hosting:** GitHub Pages

## 📦 Setup Instructions

### 1. Clone the Repository

```bash
git clone https://github.com/Engineer-Workspace/kanban.git
cd kanban
npm install
```

### 2. Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a new project (e.g., `kanban-flow`)
3. Add a Web App (`</>` icon) and copy the config

### 3. Enable Firebase Services

- **Authentication:** Enable Email/Password sign-in
- **Firestore Database:** Create in production mode
- **Authorized Domains:** Add your GitHub Pages domain

### 4. Configure Environment Variables

Create a `.env` file in the root directory (use `.env.example` as template):

```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
VITE_ADMIN_SIGNUP_CODE=your-secret-admin-code
```

### 5. Deploy Firestore Security Rules

Copy the contents of `firestore.rules` to:
Firebase Console → Firestore → Rules → Paste → Publish

### 6. Run Locally

```bash
npm run dev
```

### 7. Create First Admin

1. Go to the signup page
2. Fill in your details
3. Enter the `VITE_ADMIN_SIGNUP_CODE` in the Admin Code field
4. You'll be registered as Administrator with active status

### 8. Deploy to GitHub Pages

```bash
npm run deploy
```

This builds the project and pushes the `dist/` folder to the `gh-pages` branch.

## 📁 Project Structure

```
kanban/
├── public/
├── src/
│   ├── components/
│   │   ├── auth/          # Login, Signup, PendingApproval
│   │   ├── board/         # Board, Column, TaskCard, TaskModal
│   │   ├── layout/        # Header
│   │   └── ui/            # Button, Modal, ConfirmDialog
│   ├── context/
│   │   ├── AuthContext.jsx    # Firebase auth state
│   │   └── ThemeContext.jsx   # Dark/light mode
│   ├── lib/
│   │   ├── firebase.js        # Firebase config
│   │   ├── firestore.js       # Database operations
│   │   └── rbac.js            # Role-based permissions
│   ├── pages/
│   │   ├── Dashboard.jsx      # Board management
│   │   ├── BoardView.jsx      # Kanban board with DnD
│   │   └── AdminUsers.jsx     # User management panel
│   ├── App.jsx                # Routes + protected routes
│   ├── main.jsx              # Entry point + providers
│   └── index.css             # Tailwind + custom styles
├── firestore.rules           # Firestore security rules
├── .env.example              # Environment template
└── package.json
```

## 🚀 Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run deploy` | Build + deploy to GitHub Pages |

## 📝 Firestore Data Model

```
users/{uid}
  ├── email, displayName, role, status, createdAt, approvedBy

boards/{boardId}
  ├── name, description, createdById, memberIds[], columns[]

tasks/{taskId}
  ├── title, description, boardId, columnId, order
  ├── createdById, createdByRole, assignedToId, assignedToRole
  ├── dueDate, priority, labels[], subtasks[]
  └── createdAt, updatedAt
```

## 🔒 Security

- `.env` file is gitignored (never committed)
- Firestore rules enforce RBAC at the database level
- Users can only read/write data they're authorized for
- Admin approval required for all new signups

## 📄 License

This project is private and proprietary.