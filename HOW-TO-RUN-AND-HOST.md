# How to View and Host the Portfolio

A step-by-step guide for Windows. Commands go in **PowerShell** or the **VS Code terminal**.

---

## Part 1: View the site on your laptop

### Step 1: Install Node.js (one time only)

Node.js is already installed on the computer this was built on. On a different laptop:

1. Go to https://nodejs.org and download the **LTS** version.
2. Run the installer and keep all the default options.
3. **Close and reopen** PowerShell, then check that it worked:
   ```powershell
   node -v
   npm -v
   ```
   Both commands should print a version number. If you see "not recognized", restart your PC and try again.

### Step 2: Open the project folder

```powershell
cd D:\Projects\Portfolio
```

(If you copied the project somewhere else, `cd` into that folder instead.)

### Step 3: Install the project's packages (first time, or after copying the folder)

```powershell
npm install
```

This creates a `node_modules` folder. It takes about a minute.

### Step 4: Start the local preview

```powershell
npm run dev
```

You'll see something like:

```
Local    http://localhost:4321/
```

Open **http://localhost:4321** in your browser. That's your site.

- Edit `src\data\profile.ts`, save, and the browser updates on its own.
- To stop the server, click the terminal and press **Ctrl + C**.

### Step 5 (optional): Preview the final production version

This is exactly what will go live:

```powershell
npm run build
npm run preview
```

Then open **http://localhost:4321** again.

---

## Part 2: Host it online for free

You have two options. **Option A (Netlify)** is recommended: the contact form works there with no extra setup.

### First: put the code on GitHub (both options need this)

1. Sign in to https://github.com (account: `Taher-781`).
2. Click **+** (top right) → **New repository**.
   - Name: `portfolio` (or `Taher-781.github.io` if you plan to use GitHub Pages and want the shortest URL)
   - Choose **Public**
   - Do **not** tick "Add a README" (the project already has one)
   - Click **Create repository**
3. Back in PowerShell, inside the project folder:
   ```powershell
   cd D:\Projects\Portfolio
   git add .
   git commit -m "Add hosting guide"
   git remote add origin https://github.com/Taher-781/portfolio.git
   git push -u origin main
   ```
   If Git asks you to sign in, use the browser login it opens.

Refresh the GitHub page and your files should be there.

---

### Option A: Netlify (recommended)

1. Go to https://app.netlify.com and **sign up with GitHub**.
2. Click **Add new site** → **Import an existing project** → **GitHub**.
3. Allow Netlify to access your repos, then pick **portfolio**.
4. The build settings fill in automatically from `netlify.toml`:
   - Build command: `npm run build`
   - Publish directory: `dist`
5. Click **Deploy**. After 1–2 minutes you'll get a link like `https://random-name-123.netlify.app`.
6. **Give it a nicer name:** Site configuration → **Change site name** → e.g. `taher-jhabuawala` → you get `https://taher-jhabuawala.netlify.app`.
7. **Get contact form messages by email:**
   Site → **Forms** → **Form notifications** → **Add notification** → **Email notification** → enter your email.

**Updating the site later:** edit files, then run:
```powershell
git add .
git commit -m "Update content"
git push
```
Netlify rebuilds and publishes automatically within a minute or two.

**Quick test without GitHub (optional):** run `npm run build`, go to https://app.netlify.com/drop, and drag the `dist` folder onto the page. This is good for a quick look, but you'd have to repeat the drag every time you change something.

---

### Option B: GitHub Pages

1. Push the code to GitHub (see above).
2. In your repo on GitHub: **Settings** → **Pages** → under **Source**, choose **GitHub Actions**.
3. Go to the **Actions** tab. The workflow "Deploy to GitHub Pages" runs on every push. When it shows a green tick, your site is live at:
   - `https://taher-781.github.io/portfolio/` if the repo is named `portfolio`
   - `https://taher-781.github.io/` if the repo is named `Taher-781.github.io`
4. **Contact form fix (needed for GitHub Pages):** the built-in form only works on Netlify.
   1. Create a free form at https://formspree.io and copy its URL (looks like `https://formspree.io/f/abcd1234`).
   2. In `src\data\profile.ts`, change the last line to:
      ```ts
      contactForm: { provider: 'formspree', endpoint: 'https://formspree.io/f/abcd1234' },
      ```
      Or hide the form and keep only the email/LinkedIn/GitHub links:
      ```ts
      contactForm: { provider: 'none' },
      ```
   3. Commit and push.

---

## Part 3: After it's live

- **Test it:** open the link on your phone, try both themes, click **Download CV**, and send yourself a test message through the form.
- **Check the link preview:** paste your URL into a LinkedIn post draft (don't publish it). The preview card with your name should appear.
- **Add it everywhere:** LinkedIn (Contact info → Website), your GitHub profile, and the top of your CV.
- **Custom domain (optional):** buy a domain (e.g. `taherjhabuawala.com`), then in Netlify go to **Domain management** → **Add a domain** and follow the DNS steps.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `npm` or `node` is "not recognized" | Close and reopen PowerShell; if it still fails, restart the PC or reinstall Node.js LTS. |
| Port 4321 is already in use | An earlier server is still running. Press Ctrl + C in that terminal, or run `npm run dev -- --port 4322`. |
| `git push` is rejected | The GitHub repo wasn't empty. Run `git pull origin main --allow-unrelated-histories`, then push again. |
| Netlify build fails | Open the deploy log in Netlify. Usually it's a typo in `profile.ts`; run `npm run build` on your laptop to see the same error. |
| GitHub Pages shows a blank or unstyled page | Make sure **Settings → Pages → Source** is set to **GitHub Actions**, not "Deploy from a branch". |
| Contact form does nothing on GitHub Pages | Expected. Switch to Formspree or `none` (see Option B, step 4). |
