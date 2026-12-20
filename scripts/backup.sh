#!/bin/bash
# Password-locked backup of the LIVE Supabase project. It only reads from the live project.
#
#   pnpm backup              make a backup in ~/Agathiran-backups
#   pnpm backup:open FILE    unlock a backup into a new folder next to it
#   pnpm backup:auto on      do it every week by itself (scripts/backup-auto.sh)
#
# See docs/BACKUPS.md for what is inside and how to restore.
set -euo pipefail
umask 077 # everything created here is readable only by you

PROJECT_REF="wdifgzhukuggetpmuqmu"
DEST="${BACKUP_DIR:-$HOME/Agathiran-backups}"
# Set by "pnpm backup:auto on": the Google Drive folder, and the password in the Mac's Keychain.
APP_HOME="${AGT_HOME:-$HOME/Library/Application Support/Agathiran Backup}"
KEYCHAIN_ITEM="${AGT_KEYCHAIN:-Agathiran backup}"
# Testing only: BACKUP_SOURCE=local backs up the local stack instead of the live project.
if [ "${BACKUP_SOURCE:-live}" = "local" ]; then
  TARGET=()
  LABEL="local-test"
else
  TARGET=("--remote=$PROJECT_REF")
  LABEL="live"
fi
# Left out on purpose: temporary sign-ins (people simply log in again) and the job password.
SKIP="auth.sessions,auth.refresh_tokens,auth.mfa_amr_claims,auth.one_time_tokens,auth.flow_state,private.job_config"

cd "$(dirname "$0")/.."

fail() {
  printf '\nBACKUP PROBLEM: %s\n' "$1" >&2
  exit 1
}
# "--agent no" keeps the tool's answers the same in a terminal, in the weekly job and for an AI assistant.
supa() {
  if [ -x bin/supabase ]; then
    ./bin/supabase --experimental --agent no "$@" </dev/null # the automatic job's own copy
  else
    npx --no-install supabase --experimental --agent no "$@" </dev/null
  fi
}
# The password goes through a private pipe, never the command line.
lock() { openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass fd:3 3< <(printf '%s\n' "$PASSWORD"); }
unlock() { openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass fd:3 -in "$1" 3< <(printf '%s\n' "$PASSWORD"); }
ask() {
  printf '%s' "$1" >&2
  IFS= read -rs REPLY || fail "No password was entered."
  printf '\n' >&2
}

# Copy the newest live backup to Google Drive, if a folder was chosen. Never deletes anything.
copy_to_drive() {
  local folder newest
  [ -f "$APP_HOME/drive-folder" ] || return 0
  folder="$(cat "$APP_HOME/drive-folder")"
  newest="$(ls -t "$DEST"/agathiran-live-*.tar.gz.enc 2>/dev/null | head -1)"
  [ -n "$newest" ] || return 0
  [ ! -f "$folder/$(basename "$newest")" ] || return 0
  # The parent must exist: otherwise Google Drive is closed or signed out.
  if [ -d "$(dirname "$folder")" ] && mkdir -p "$folder" && cp "$newest" "$folder/" && cmp -s "$newest" "$folder/$(basename "$newest")"; then
    printf 'Copied to Google Drive: %s\n' "$(basename "$folder")/$(basename "$newest")"
  else
    rm -f "$folder/$(basename "$newest")" 2>/dev/null || true
    fail "The backup is saved on this Mac, but it could not be copied to Google Drive. Is the Google Drive app open and signed in?"
  fi
}

WORK=""
PARTIAL=""
LOCK=""
cleanup() {
  [ -z "$LOCK" ] || rm -rf "$LOCK"
  [ -z "$WORK" ] || rm -rf "$WORK"
  [ -z "$PARTIAL" ] || rm -f "$PARTIAL"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

# ---------------------------------------------------------------- open a backup
if [ "${1:-}" = "open" ]; then
  FILE="${2:-}"
  [ -f "$FILE" ] || fail "File not found. Use: pnpm backup:open ~/Agathiran-backups/NAME.tar.gz.enc"
  OUT="${FILE%.tar.gz.enc}"
  [ "$OUT" != "$FILE" ] || fail "That is not a backup file (it should end in .tar.gz.enc)."
  [ ! -e "$OUT" ] || fail "$OUT already exists. Move or delete it first."
  ask "Backup password: "
  PASSWORD="$REPLY"
  WORK="$(mktemp -d "$(dirname "$FILE")/.opening.XXXXXX")"
  unlock "$FILE" 2>/dev/null | tar -xzf - -C "$WORK" 2>/dev/null || fail "Wrong password, or the file is damaged."
  (cd "$WORK" && shasum -a 256 -c CHECKSUMS.txt >/dev/null 2>&1) || fail "This backup file is damaged. Use another copy."
  mv "$WORK" "$OUT"
  WORK=""
  printf 'Opened: %s\nIt is NOT locked any more and holds private details. Delete it when you are done.\n' "$OUT"
  exit 0
fi
if [ "${1:-}" = "drive" ]; then
  copy_to_drive
  exit 0
fi
[ $# -eq 0 ] || fail "Unknown option: $1"

# ---------------------------------------------------------------- make a backup
docker info >/dev/null 2>&1 || fail "Docker is not running. Open Docker Desktop, wait until it has started, and try again."

if PASSWORD="$(security find-generic-password -s "$KEYCHAIN_ITEM" -w 2>/dev/null)" && [ -n "$PASSWORD" ]; then
  echo "Using the backup password saved in your Mac's Keychain."
else
  [ -z "${BACKUP_AUTO:-}" ] || fail "The backup password is not in the Keychain. Run: pnpm backup:auto on"
  ask "Choose the backup password (at least 10 characters, nothing shows while you type): "
  PASSWORD="$REPLY"
  [ "${#PASSWORD}" -ge 10 ] || fail "The password needs at least 10 characters."
  ask "Type it again: "
  [ "$PASSWORD" = "$REPLY" ] || fail "The two passwords are different. Nothing was saved."
fi

mkdir -p "$DEST"
# Two backups at once would break each other's login to the live project.
if ! mkdir "$DEST/.running" 2>/dev/null; then
  kill -0 "$(cat "$DEST/.running/pid" 2>/dev/null || echo 0)" 2>/dev/null && [ -s "$DEST/.running/pid" ] &&
    fail "Another backup is running. Wait for it to finish."
fi
LOCK="$DEST/.running"
echo $$ >"$LOCK/pid"

WORK="$(mktemp -d)"
B="$WORK/backup"
LOGS="$WORK/logs"
mkdir -p "$B/files" "$LOGS" "$DEST"
chmod 700 "$DEST"

echo "Copying the $LABEL data (this can take a few minutes)..."
run() { # run NAME COMMAND... : keeps the output and shows it only if it fails
  local name="$1"
  shift
  "$@" >"$LOGS/$name" 2>&1
}
# The file list can load meanwhile, but the two database copies must take turns: each one
# resets the same temporary login, so running them together makes one fail.
run files-list supa storage ls ${TARGET[@]+"${TARGET[@]}"} --output-format json ss:/// & LIST=$!
BAD=""
run structure supa db dump ${TARGET[@]+"${TARGET[@]}"} -f "$B/structure.sql" || BAD="$BAD structure"
run data supa db dump ${TARGET[@]+"${TARGET[@]}"} --data-only --use-copy -x "$SKIP" -f "$WORK/data.sql" || BAD="$BAD data"
wait $LIST || BAD="$BAD files-list"
for name in $BAD; do
  printf '\n--- %s\n' "$name" >&2
  tail -5 "$LOGS/$name" >&2
done
[ -z "$BAD" ] || fail "Could not copy:$BAD. Nothing was saved."

# Uploaded files, one storage area at a time.
BUCKETS="$(tr -d ' \n' <"$LOGS/files-list" | sed -n 's/.*"paths":\[\([^]]*\)\].*/\1/p' | tr ',' '\n' | tr -d '"/')"
[ -n "$BUCKETS" ] || fail "Could not read the list of uploaded files. Nothing was saved."
for bucket in $BUCKETS; do
  run "files-$bucket" supa storage cp -r ${TARGET[@]+"${TARGET[@]}"} "ss:///$bucket" "$B/files" || {
    tail -5 "$LOGS/files-$bucket" >&2
    fail "Could not copy the uploaded files in $bucket. Nothing was saved."
  }
done

# ---------------------------------------------------------------- is it complete?
rows() { # rows TABLE : how many rows of "schema"."table" are in data.sql
  awk -v head="COPY $1 " 'index($0, head) == 1 { on = 1; next } on && $0 == "\\." { exit } on { n++ } END { print n + 0 }' "$WORK/data.sql"
}
grep -q '^-- PostgreSQL database dump complete' "$WORK/data.sql" || fail "The data copy is cut short. Nothing was saved."
grep -q 'CREATE TABLE IF NOT EXISTS "public"."profiles"' "$B/structure.sql" || fail "The database structure is incomplete. Nothing was saved."
ACCOUNTS="$(rows '"auth"."users"')"
PROFILES="$(rows '"public"."profiles"')"
REQUESTS="$(rows '"public"."requests"')"
LISTED="$(rows '"storage"."objects"')"
COPIED="$(find "$B/files" -type f | wc -l | tr -d ' ')"
[ "$ACCOUNTS" -gt 0 ] && [ "$PROFILES" -gt 0 ] || fail "The copy has no accounts in it. Nothing was saved."
[ "$COPIED" -eq "$LISTED" ] || fail "The database lists $LISTED uploaded files but $COPIED were copied. If someone was uploading just now, try again."

# Turn the copied data into a file that can be loaded straight into a new, empty project.
# The migrations there already create the starting rows (districts, roles...), so those are
# cleared first. Storage rows are left out: uploading the files again creates them.
{
  cat <<'SQL'
\set ON_ERROR_STOP on
begin;
do $$ begin
  if exists (select 1 from public.profiles) or exists (select 1 from auth.users) then
    raise exception 'STOP: this project already has people in it. Restore only into a new, empty project.';
  end if;
end $$;
set session_replication_role = replica;
SQL
  awk '/^COPY "(public|private)"\./ { list = list (list ? ", " : "") $2 } END { print "truncate " list " cascade;" }' "$WORK/data.sql"
  awk '
    skip { if ($0 == "\\.") skip = 0; next }
    /^COPY "storage"\./ { skip = 1; next }
    copy { print; if ($0 == "\\.") copy = 0; next }
    /^COPY / { copy = 1; print; next }
    /^SELECT pg_catalog.setval\(.*"(auth|storage)"\./ { next }
    /^RESET ALL;/ { next }
    { print }
  ' "$WORK/data.sql"
  printf 'set session_replication_role = origin;\ncommit;\n'
} >"$B/restore-data.sql"

# The migrations here must match the live database, or a restore would rebuild an older version.
run applied supa db query ${TARGET[@]+"${TARGET[@]}"} --read-only --output-format json \
  "select version from supabase_migrations.schema_migrations order by 1" || fail "Could not read the live database version. Nothing was saved."
OUTDATED=""
VERSIONS="$(grep -oE '"version": *"[0-9]+"' "$LOGS/applied" | grep -oE '[0-9]+' || true)"
[ -n "$VERSIONS" ] || fail "Could not read the live database version. Nothing was saved."
for v in $VERSIONS; do
  ls supabase/migrations/"$v"_*.sql >/dev/null 2>&1 || OUTDATED="$OUTDATED $v"
done

cp -R supabase/migrations "$B/migrations" # rebuilds the database exactly, including its security rules
cp docs/BACKUPS.md "$B/HOW-TO-RESTORE.md"
printf 'Source: %s\nMade: %s\nCode version: %s\nLogin accounts: %s\nPeople: %s\nRequests: %s\nUploaded files: %s\n' \
  "$LABEL $PROJECT_REF" "$(date '+%Y-%m-%d %H:%M %Z')" "$(cat VERSION 2>/dev/null || git rev-parse --short HEAD 2>/dev/null || echo unknown)" \
  "$ACCOUNTS" "$PROFILES" "$REQUESTS" "$COPIED" >"$B/SUMMARY.txt"
[ -z "$OUTDATED" ] || printf 'WARNING: migrations missing from this backup:%s\n' "$OUTDATED" >>"$B/SUMMARY.txt"
(cd "$B" && find . -type f ! -name CHECKSUMS.txt -print0 | xargs -0 shasum -a 256 >CHECKSUMS.txt)

# ---------------------------------------------------------------- lock it, then prove it opens
NAME="agathiran-$LABEL-$(date '+%Y-%m-%d-%H%M%S').tar.gz.enc"
PARTIAL="$DEST/.$NAME.partial"
COPYFILE_DISABLE=1 tar -czf - -C "$B" . | lock >"$PARTIAL" || fail "Could not write the backup (is the disk full?). Nothing was saved."
mkdir "$WORK/check"
unlock "$PARTIAL" | tar -xzf - -C "$WORK/check" || fail "The saved backup would not open again. Nothing was saved."
(cd "$WORK/check" && shasum -a 256 -c CHECKSUMS.txt >/dev/null) || fail "The saved backup does not match the original. Nothing was saved."
mv "$PARTIAL" "$DEST/$NAME"
PARTIAL=""

printf '\nBackup saved and checked.\n'
sed -n '4,$p' "$B/SUMMARY.txt"
printf 'File: %s (%s)\n' "$DEST/$NAME" "$(du -h "$DEST/$NAME" | cut -f1 | tr -d ' ')"
if [ "$LABEL" = "live" ] && [ -f "$APP_HOME/drive-folder" ]; then
  copy_to_drive
else
  printf 'Now copy this file somewhere else too, such as a private Google Drive folder.\n'
fi
[ -z "$OUTDATED" ] || printf 'NOTE: the live database is newer than this copy of the code. Get the latest code, then run: pnpm backup:auto on\n'
