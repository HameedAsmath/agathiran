# Backups

The free Supabase plan has no backups to download, so the live data is copied **every week** to this Mac and to Google Drive. Every file is locked with the backup password: without it, nobody can open the backups.

## Automatic weekly backup (Mac)

Open the Google Drive app and sign in, then run this in the project folder:

```bash
pnpm backup:auto on
```

The first time, it asks for a backup password twice (at least 10 characters; English letters, numbers and symbols). The Mac's Keychain keeps it for the weekly job. **Save it in your password manager too**, for the day this Mac is lost.

- It looks once an hour and at login, and makes a backup when the last one is 7 days old. If the Mac was off or asleep, it catches up later. It opens Docker if needed.
- Files go to `Agathiran-backups` in your home folder and to a folder with the same name in Google Drive.
- It shows a notification when a backup is saved, and a window (at most once a day) when something is wrong. After a problem it tries again 6 hours later.
- Old backups are never deleted. Once in a while, delete ones you no longer need: they hold personal details.

Check it, or turn it off:

```bash
pnpm backup:auto status
```

```bash
pnpm backup:auto off
```

**After changing the database (new migrations), run `pnpm backup:auto on` again.** The job uses its own copy of the code, in `~/Library/Application Support/Agathiran Backup`, because macOS does not let background jobs read the Desktop. If you forget, the backup is still made and a message reminds you.

"In the Google Drive folder: yes" means the file is in the folder on this Mac. The Drive app then uploads it, so look in Google Drive on your phone now and then.

## Make a backup now

For example before a big change. Docker Desktop must be open:

```bash
pnpm backup
```

Wait for **"Backup saved and checked."** (about 2 minutes). If you see **"BACKUP PROBLEM"**, the message says what went wrong. It uses the password from the Keychain, or asks for one if automatic backups were never turned on. It only reads from the live project.

## What is inside

| Item | Contents |
| --- | --- |
| `SUMMARY.txt` | Date, code version and how many accounts, people, requests and files were copied |
| `restore-data.sql` | All data, including login accounts (passwords only in scrambled form) |
| `files/` | Uploaded documents, profile photos and poster pictures |
| `migrations/` | Rebuilds the database structure and its security rules |
| `structure.sql` | The structure as it was on the day, for reference |
| `CHECKSUMS.txt` | Proves nothing is missing or damaged |

**Not inside:** current sign-ins (everyone logs in again after a restore), the scheduled-job password, the keys in Vercel, and the settings in the Supabase dashboard (Brevo SMTP).

## Look inside a backup

```bash
pnpm backup:open ~/Agathiran-backups/FILE_NAME.tar.gz.enc
```

This makes an unlocked folder next to the file. **Delete that folder when you are done**, and never put it in the project folder or on GitHub.

If this script is ever lost, the file can still be opened with:

```bash
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in FILE_NAME.tar.gz.enc | tar -xz
```

## Restore

Always restore into a **new, empty** Supabase project. The restore file refuses to run where there are already people.

1. Create a new project in Supabase (Mumbai).
2. Open the backup as above, and check out the code version named in `SUMMARY.txt`.
3. Build the database. Replace `NEW_REF` with the new project's reference; check the preview before the second command:

   ```bash
   npx supabase db push --remote=NEW_REF --dry-run
   ```

   ```bash
   npx supabase db push --remote=NEW_REF
   ```

   Do **not** add `--include-seed`: the backup already has that data.

4. Load the data. Copy the *session pooler* connection address from Supabase → Connect, without the password in it; you will be asked for the password:

   ```bash
   psql "CONNECTION_ADDRESS" -f restore-data.sql
   ```

   It is all or nothing: if anything fails, nothing is changed.

5. Upload the files. For each folder inside `files/` that isn't empty (`avatars`, `documents`, `poster-art`, `request-files`), run this for each item in it:

   ```bash
   npx supabase --experimental storage cp -r files/avatars/ITEM ss:///avatars/ITEM --remote=NEW_REF
   ```

6. Follow [DEPLOYMENT.md](./DEPLOYMENT.md) for the rest: login settings, email templates and SMTP, the scheduled-job address and password (`private.job_config`), and the new Supabase address and keys in Vercel, then redeploy.
7. Log in and compare the numbers with `SUMMARY.txt`.

**Tested 20 December 2026** in a temporary local database: every table matched the original, the uploaded files came back, and a restored account could log in. A restore into a new hosted project has not been tried.
