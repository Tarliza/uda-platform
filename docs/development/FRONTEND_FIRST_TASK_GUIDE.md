# Welcome to the UDA Development Team! 💙

**Unified Digital Alliance (UDA)**  
**For:** @thimnambekwa-cyber  
**Role:** Frontend Developer  
**First task:** [UDA-FE-001 — Improve mobile-first UDA Learn frontend](https://github.com/Tarliza/uda-platform/issues/10)

Hello and welcome! You will help build the part of the UDA website that people can **see and use**. This is called the **frontend**. You will use HTML, CSS, JavaScript, React and Next.js.

You do not have to know everything already. Ask questions when something is not clear.

> **Important:** Work on your **own branch**, not `main`. Send your changes in a **pull request** for review. Do not change login, database, Supabase, security or live website settings.

## Part 1 — GitHub words explained

| Word | Simple meaning |
| --- | --- |
| Repository (repo) | The project folder on GitHub |
| `main` | The main copy of the project |
| Branch | Your own safe place to make code changes |
| Commit | A saved set of code changes |
| Push | Send your commits from your computer to GitHub |
| Pull | Bring new GitHub changes to your computer |
| Issue | A task that someone needs to do |
| Pull request (PR) | Ask the team to check your changes before adding them to `main` |

## Part 2 — First, get into the project

### Step 1: Accept the invitation

1. Sign in at [github.com](https://github.com).
2. Check your email or GitHub notifications for an invite to **Tarliza/uda-platform**.
3. Open it and press **Accept invitation**.
4. If you cannot find it, tell the project leader. You cannot open our private code until you have access.

### Step 2: Find your way around GitHub

Open the [UDA repository](https://github.com/Tarliza/uda-platform).

- **Code**: See project files.
- **Issues**: Read tasks to do. Start with [Issue #10](https://github.com/Tarliza/uda-platform/issues/10).
- **Pull requests**: See work waiting for a code review.
- **Actions**: See automatic test results.

Read the issue before writing code.

## Part 3 — Set up your computer

These steps are for a **laptop or desktop**.

### Step 3: Install the tools

Install these free tools:

1. [VS Code](https://code.visualstudio.com) — where you write code.
2. [Node.js](https://nodejs.org) — choose a currently supported **LTS** release; this runs the UDA website on your computer.
3. [GitHub Desktop](https://desktop.github.com) — a simple way to use GitHub without many commands.

### Step 4: Copy the repository to your computer

1. Open **GitHub Desktop** and sign in.
2. Click **File → Clone repository**.
3. Choose **Tarliza/uda-platform**.
4. Pick a folder on your computer and click **Clone**.

You only clone it **once**.

### Step 5: Make your own branch

1. In GitHub Desktop, select the **main** branch.
2. Press **Fetch origin**. If it shows **Pull origin**, click that too.
3. Click **Current branch → New branch**.
4. Name it exactly: `feat/learn-frontend-improvements`
5. Create the branch and click **Publish branch**.

Do not work directly on `main`.

### Step 6: Open the code

In GitHub Desktop, choose **Repository → Open in Visual Studio Code**.

In VS Code, choose **Terminal → New Terminal**. Run:

```bash
npm ci
```

When that finishes, run:

```bash
npm run dev
```

Open the local address shown in the terminal, usually [http://localhost:3000](http://localhost:3000). Go to **/learn**.

Keep this terminal running while you work. Press **Ctrl+C** to stop it later.

> You can do this frontend task without Supabase passwords, API secrets, member data or access to the live database. If the setup asks for a secret, **stop and ask the team**. Never put secrets in GitHub.

## Part 4 — Your exact first coding task

### Your goal

Make the **UDA Learn** page easier to use and better-looking on a phone and computer. Improve what already exists. **Do not make a whole new website.**

The Learn page already has **three pathways**:

1. **Web Development**
2. **Python Programming**
3. **Data Analysis**

### Step 7: Look at the page first

Open `http://localhost:3000/learn`. Click all three pathway links. Look at the cards, lesson pages, practice links, code examples and **Check your answer** sections.

### Step 8: Find these files in VS Code

| File | What it is for |
| --- | --- |
| `src/app/learn/page.tsx` | The main Learn page and three cards |
| `src/app/learn/[pathway]/page.tsx` | The page for each lesson |
| `src/app/globals.css` | Website styles |
| `src/app/learn/pathways.ts` | The existing lesson information |

Your main changes should be in **`src/app/learn/page.tsx`** and **`src/app/globals.css`**. Make small changes to the lesson page only if needed. Do not change the lesson facts or existing pathways.

### Step 9: Create ONE reusable React card

Create the folder `src/components` if it does not exist. Inside it, create:

`src/components/PathwayCard.tsx`

This file must contain a **reusable React component** called **`PathwayCard`**.

The component must show:
- The pathway name (**title**).
- A short sentence explaining it (**description**).
- A link to the small practice on the Learn page (**exerciseId** and **exerciseLabel**).
- A link to the full lesson (**slug**).

For example, the Web Development card should read:

**Web Development**  
Learn the foundations of building for the web.  
**Practice:** Organise a web page  
**Open Web Development lesson**

The full lesson link goes to **`/learn/web-development`**. Use Next.js's existing `Link` component for lesson links.

Use **props** so the **same** `PathwayCard` component works for Web Development, Python Programming and Data Analysis. Do **not** make three separate component files.

### Step 10: Put the component into the Learn page

In `src/app/learn/page.tsx`:
1. Find the three old card sections.
2. Import your new `PathwayCard` component.
3. Use it **three times**, with the correct title, description, slug, exercise ID and exercise label for each pathway.
4. Keep the rest of the exercises and **Check your answer** sections on the page.

The practice sections are `#web`, `#python` and `#data`. The lesson URLs are `/learn/web-development`, `/learn/python-programming` and `/learn/data-analysis`.

### Step 11: Improve the card design

In `src/app/globals.css`, make the cards look tidy:

**On a computer**
- Show three cards side by side when there is enough room.
- Use clear spacing, readable words, nice borders and visible links.
- Keep all cards neat and easy to understand.

**On a phone**
- Stack the cards one below another.
- Nothing must overlap or be cut off.
- No sideways page scrolling.
- Make links easy to tap.

Keep **UDA's existing colours and official logo**. Do not replace the logo or redesign unrelated pages.

### Step 12: Make the lesson pages easier to read

Open `src/app/learn/[pathway]/page.tsx`. Make only small presentation improvements if needed:
- Make headings and code examples clear.
- Make **Check your answer** easy to find and use.
- Keep lesson navigation easy on a phone.
- Keep the **.txt worksheet** links working.
- If the separate offline HTML lesson feature is later merged, do not break its download links.

Do not add student accounts, login, fake progress tracking or private user information.

## Part 5 — Test what you made

### Step 13: Check it yourself

Open the website on your computer and check:
- All three cards show up.
- All three full lesson links work.
- All three practice links work.
- Lesson examples are readable.
- Each **Check your answer** section opens and closes.

### Step 14: Check the phone view

Using Chrome:
1. Open the Learn page.
2. Press **F12**.
3. Click the small **phone/tablet icon** in Developer Tools.
4. Set the width to **320px**.
5. Check that everything fits and there is no sideways scroll.
6. Also check a larger size such as **1280px**.

Take **two screenshots**: one computer view, one phone-sized view.

### Step 15: Run the project checks

In VS Code, stop `npm run dev` with **Ctrl+C**, then run each command:

```bash
npm run typecheck
npm run lint
npm run build
```

If Playwright Chromium is installed, run:

```bash
npx playwright test
```

If Playwright says its browser is missing, install it first:

```bash
npx playwright install chromium
```

**Say which checks passed, which failed, and which you could not run.** If you get an error and cannot fix it, share the error with the team.

## Part 6 — Save and send your work

### Step 16: Commit in GitHub Desktop

1. Open GitHub Desktop.
2. Check that your current branch is **`feat/learn-frontend-improvements`**.
3. Review the changed files.
4. In the **Summary** box, type: `Improve UDA Learn pathway cards and mobile layout`.
5. Click **Commit to feat/learn-frontend-improvements**.

### Step 17: Push to GitHub

Click **Push origin** in GitHub Desktop. Your changes are now on GitHub **on your branch**, not on `main`.

### Step 18: Open a pull request

1. Open the UDA GitHub repository and click **Pull requests → New pull request**.
2. Choose **base: main** and **compare: feat/learn-frontend-improvements**.
3. Title: **Improve UDA Learn frontend and mobile layout**.
4. In the description, explain:
   - What you created and changed.
   - Which tests passed, failed or were not run.
   - What you checked on a phone-sized screen.
   - Attach your computer and phone-size screenshots.
   - Write **Closes #10** to link the assignment.
5. Create a **draft pull request**. If that option is unavailable, open a normal PR but **do not merge it yourself**.
6. Send the pull request link to the project leader.

If someone asks for a fix, edit your files on **the same branch**, commit and push again. The pull request updates by itself.

## Part 7 — Rules for working safely

1. Work only on your **own branch**; never edit `main` directly.
2. Do **not** merge your own pull request.
3. Work on **frontend only** for now.
4. Do **not** edit backend APIs, login, Supabase, database permissions or security.
5. Never upload passwords, API keys, tokens or private member data.
6. Do not change the original UDA logo or delete important files.
7. Do not change other people's branches or the open security and offline feature PRs.
8. If you are unsure, ask the team before making a big change.

## Part 8 — Final checklist

Your first task is ready for review when:

- [ ] I created `src/components/PathwayCard.tsx`.
- [ ] The same component displays all three pathways.
- [ ] I improved the page for phones and computers.
- [ ] I made the lesson pages easier to read where needed.
- [ ] I checked every practice and lesson link.
- [ ] I tested at **320px** and a desktop width.
- [ ] I kept the lessons, downloads, colours and UDA logo.
- [ ] I ran the project checks and wrote down the results.
- [ ] I took phone-sized and computer screenshots.
- [ ] I committed and pushed my work.
- [ ] I opened a **draft pull request** linked to **Issue #10**.
- [ ] I sent the pull request link to the project leader.

**After this first task**, the team may give you more frontend work on UDA Learn, Connect and Works.

Welcome to **Unified Digital Alliance**!  
*Uniting Talent. Building Futures.* 💙
