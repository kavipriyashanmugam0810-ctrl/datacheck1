# Put DataCheck online with GitHub Pages

This guide assumes you have never used GitHub. It takes about 10 minutes and costs nothing.

## Before you start

1. Unzip `datacheck.zip` on your computer. You get a folder containing `index.html`, `style.css` and the other files.
2. Open that folder. **You will upload the files inside it, not the ZIP and not the folder itself.**

## 1. Create a GitHub account

1. Go to <https://github.com> and select **Sign up**.
2. Enter your email, a password and a username. Your username becomes part of your site address.
3. Confirm your email address using the code GitHub sends you.

## 2. Create a repository

1. Select the **+** at the top right, then **New repository**.
2. Name it, for example `datacheck`.
3. Choose **Public**. (Free GitHub Pages needs a public repository.)
4. Tick **Add a README file** only if you want; you can skip it.
5. Select **Create repository**.

## 3. Upload the files

1. On the repository page, select **Add file**, then **Upload files**.
2. Open the unzipped folder on your computer, select **all the files inside it**, and drag them onto the GitHub page.
3. Check that `index.html` is listed at the top level, not inside another folder.
4. Scroll down, write a message such as `Add DataCheck`, and select **Commit changes**.

## 4. Turn on GitHub Pages

1. Select the **Settings** tab of your repository.
2. In the left menu, select **Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Under **Branch**, choose **main** and the folder **/(root)**, then select **Save**.

## 5. Wait, then open your site

1. Wait one to three minutes. Refresh the Pages settings screen until a message says your site is live.
2. Your address is `https://YOUR-USERNAME.github.io/datacheck/`. Open it.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Page shows 404 | Wait a few more minutes. Then check that `index.html` is in the repository root, not in a subfolder. |
| Page loads but has no styling | The CSS files were not uploaded or are in a subfolder. Upload all files to the root. |
| Pages settings do not show a branch | Make sure the repository is Public and has at least one commit. |
| Excel files will not open | Excel support loads from the internet (cdnjs). Check your connection, reload, or save the file as CSV. |
| Changes do not appear | Edit or upload the file again, commit, wait a minute, then hard refresh (Ctrl+Shift+R, or Cmd+Shift+R on Mac). |
| Uploaded the ZIP by mistake | Delete it in the repository, unzip it on your computer, and upload the files inside. |

## Updating later

Select **Add file**, then **Upload files**, drop the changed files with the same names and commit. GitHub replaces them and the site updates in about a minute.
