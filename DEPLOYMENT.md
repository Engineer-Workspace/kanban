# 🚀 GitHub Pages Deployment Guide

This document provides quick reference commands for building, committing, pushing, and publishing the Kanban application to GitHub Pages.

---

## 1. ⚡ Quick Publish Command (Single Command)

To build the application and deploy directly to GitHub Pages:

```bash
npm run deploy
```

> **Note**: This command automatically executes `npm run build` (`vite build`) and publishes the `dist/` production folder to the `gh-pages` branch via `gh-pages -d dist`.

---

## 2. 🔄 Full Git Workflow (Commit, Push & Deploy)

When you make changes to the source code, run this sequence:

```bash
# 1. Stage all changes
git add .

# 2. Commit with a descriptive message
git commit -m "Update feature or fix"

# 3. Push source code to main branch
git push origin main

# 4. Publish build to GitHub Pages
npm run deploy
```

---

## 3. ⚙️ Initial GitHub Pages Setup (One-Time Setup)

If GitHub Pages is disabled or showing `None` in repository settings:

1. Go to your GitHub repository: **Settings -> Pages** (under *Code and automation*).
2. Under **Build and deployment**:
   - **Source**: Select `Deploy from a branch`.
   - **Branch**: Select **`gh-pages`** and folder **`/ (root)`**.
3. Click **Save**.

---

## 4. 🌐 Live App Access

Once deployed, access the app at:
- **URL**: `https://<your-username-or-org>.github.io/kanban/`

*(Perform a hard refresh with `Ctrl + F5` or `Cmd + Shift + R` if changes do not appear immediately due to browser caching).*
