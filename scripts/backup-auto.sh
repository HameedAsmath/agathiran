#!/bin/bash
# Weekly automatic backup on this Mac (see docs/BACKUPS.md).
#
#   pnpm backup:auto on       turn it on, or refresh it after the code changes
#   pnpm backup:auto status   when was the last backup, and is it in Google Drive?
#   pnpm backup:auto off      turn it off (backups and the saved password stay)
#
# macOS does not let background jobs read the Desktop, so "on" makes a small copy of what the
# job needs in ~/Library/Application Support/Agathiran Backup and runs from there.
set -euo pipefail
umask 077

export AGT_HOME="${AGT_HOME:-$HOME/Library/Application Support/Agathiran Backup}"
export AGT_KEYCHAIN="${AGT_KEYCHAIN:-Agathiran backup}"
export BACKUP_DIR="${BACKUP_DIR:-$HOME/Agathiran-backups}"
LABEL="${AGT_LABEL:-in.agathiran.backup}"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG="$AGT_HOME/last-run.log"
WEEK=$((7 * 86400))
NOW="$(date +%s)"

fail() {
  printf '\nBACKUP PROBLEM: %s\n' "$1" >&2
  exit 1
}
newest() { ls -t "$BACKUP_DIR"/agathiran-live-*.tar.gz.enc 2>/dev/null | head -1 || true; }
age_of() { echo $((NOW - $(stat -f %m "$1"))); }
in_drive() { [ -f "$AGT_HOME/drive-folder" ] && [ -f "$(cat "$AGT_HOME/drive-folder")/$(basename "$1")" ]; }

turn_on() {
  cd "$(dirname "$0")/.."
  [ -f package.json ] || fail "Run this from the project folder: pnpm backup:auto on"

  # Google Drive folder: AGT_DRIVE overrides the search.
  local drive="${AGT_DRIVE:-}" found=()
  if [ -z "$drive" ]; then
    for d in "$HOME"/Library/CloudStorage/GoogleDrive-*/"My Drive"; do [ ! -d "$d" ] || found+=("$d"); done
    [ ${#found[@]} -ne 0 ] || fail "Google Drive was not found. Open the Google Drive app, sign in, and try again."
    [ ${#found[@]} -eq 1 ] || fail "There are several Google Drive accounts. Choose one: AGT_DRIVE=\"/path/to/My Drive\" pnpm backup:auto on"
    drive="${found[0]}"
  fi
  mkdir -p "$drive/Agathiran-backups" || fail "Could not create the folder in Google Drive."

  # Password: kept in the Mac's Keychain. The security tool asks for it itself.
  if ! security find-generic-password -s "$AGT_KEYCHAIN" >/dev/null 2>&1; then
    echo "Choose the backup password: at least 10 characters, using English letters, numbers and symbols."
    echo "Save it in your password manager too. Nothing shows while you type."
    security add-generic-password -a "$USER" -s "$AGT_KEYCHAIN" -w || fail "The password was not saved. Please try again."
    local pw
    pw="$(security find-generic-password -s "$AGT_KEYCHAIN" -w)"
    # Keychain hands back other alphabets as code, which would lock the files with the wrong text.
    if [ "${#pw}" -lt 10 ] || security find-generic-password -s "$AGT_KEYCHAIN" -g 2>&1 >/dev/null | grep -q '^password: 0x'; then
      security delete-generic-password -s "$AGT_KEYCHAIN" >/dev/null 2>&1
      fail "The password needs at least 10 characters, using only English letters, numbers and symbols. Please try again."
    fi
  fi

  local tool
  tool="$(find node_modules/.pnpm/@supabase+cli-darwin-*/node_modules -type f -name 'supabase*' -perm -u+x 2>/dev/null | head -1)"
  [ -n "$tool" ] || fail "The Supabase tool is missing. Run pnpm install first."
  launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
  mkdir -p "$AGT_HOME/scripts" "$AGT_HOME/docs" "$AGT_HOME/supabase" "$AGT_HOME/bin" "$HOME/Library/LaunchAgents"
  rm -rf "$AGT_HOME/supabase/migrations" "$AGT_HOME/bin"
  mkdir -p "$AGT_HOME/bin"
  cp scripts/backup.sh scripts/backup-auto.sh "$AGT_HOME/scripts/"
  cp docs/BACKUPS.md "$AGT_HOME/docs/"
  cp -R supabase/migrations "$AGT_HOME/supabase/"
  cp -R "$(dirname "$tool")/." "$AGT_HOME/bin/"
  [ -x "$AGT_HOME/bin/supabase" ] || fail "The Supabase tool could not be copied."
  git rev-parse --short HEAD >"$AGT_HOME/VERSION"
  printf '%s\n' "$drive/Agathiran-backups" >"$AGT_HOME/drive-folder"
  rm -f "$AGT_HOME/last-attempt" "$AGT_HOME/last-alert"

  # Looks once an hour and at login; does nothing unless a backup is due.
  cat >"$PLIST" <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array>
    <string>/bin/bash</string><string>$AGT_HOME/scripts/backup-auto.sh</string><string>run</string>
  </array>
  <key>EnvironmentVariables</key><dict>
    <key>PATH</key><string>/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
    <key>AGT_HOME</key><string>$AGT_HOME</string>
    <key>AGT_KEYCHAIN</key><string>$AGT_KEYCHAIN</string>
    <key>AGT_LABEL</key><string>$LABEL</string>
    <key>BACKUP_DIR</key><string>$BACKUP_DIR</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>3600</integer>
  <key>ProcessType</key><string>Background</string>
</dict></plist>
XML
  plutil -lint "$PLIST" >/dev/null || fail "The schedule file is not valid."
  launchctl bootstrap "gui/$(id -u)" "$PLIST" || fail "macOS did not accept the schedule."
  printf '\nAutomatic backup is ON. If one is due, it starts now and takes a few minutes.\n'
  printf 'On this Mac: %s\nGoogle Drive: %s\n' "$BACKUP_DIR" "$drive/Agathiran-backups"
  printf 'Check it with: pnpm backup:auto status\n'
}

status() {
  local last
  if launchctl print "gui/$(id -u)/$LABEL" >/dev/null 2>&1; then echo "Automatic backup: ON"; else echo "Automatic backup: OFF"; fi
  if is_running; then echo "A backup is running now."; fi
  last="$(newest)"
  if [ -z "$last" ]; then
    echo "Last backup: none yet"
  else
    echo "Last backup: $(stat -f %Sm -t '%d %b %Y, %H:%M' "$last") ($(basename "$last"))"
    if in_drive "$last"; then echo "In the Google Drive folder: yes"; else echo "In the Google Drive folder: NO"; fi
    echo "Next one due: $(date -r $(($(stat -f %m "$last") + WEEK)) '+%d %b %Y')"
  fi
  [ ! -f "$LOG" ] || ! grep -q 'BACKUP PROBLEM' "$LOG" || grep 'BACKUP PROBLEM' "$LOG" | sed 's/^/Last try: /'
}

notify() { osascript -e 'on run a' -e 'display notification (item 1 of a) with title "Agathiran backup"' -e 'end run' "$1" >/dev/null 2>&1 || true; }
# Problems open a window, at most once a day, because notifications are easy to miss.
alert() {
  [ "$(cat "$AGT_HOME/last-alert" 2>/dev/null || true)" != "$(date +%F)" ] || return 0
  date +%F >"$AGT_HOME/last-alert"
  [ -z "${AGT_NO_ALERT:-}" ] || return 0
  osascript -e 'on run a' -e 'display dialog (item 1 of a) with title "Agathiran backup" buttons {"OK"} default button 1 with icon caution giving up after 3000' -e 'end run' "$1" >/dev/null 2>&1 || true
}

is_running() { [ -d "$BACKUP_DIR/.running" ] && kill -0 "$(cat "$BACKUP_DIR/.running/pid" 2>/dev/null || echo x)" 2>/dev/null; }

run_if_due() {
  local last
  ! is_running || return 0 # you are making one by hand right now
  last="$(newest)"
  if [ -n "$last" ] && [ "$(age_of "$last")" -lt "$WEEK" ]; then
    in_drive "$last" || bash "$AGT_HOME/scripts/backup.sh" drive >"$LOG" 2>&1 || alert "$(grep -h 'BACKUP PROBLEM' "$LOG" | cut -c17-)"
    return 0
  fi
  # After a failed try, wait 6 hours before the next one.
  [ ! -f "$AGT_HOME/last-attempt" ] || [ "$(age_of "$AGT_HOME/last-attempt")" -ge 21600 ] || return 0
  if ! curl -s -o /dev/null --max-time 15 https://api.supabase.com; then
    # Offline is normal for a while; speak up only when the backup is clearly overdue.
    [ -z "$last" ] || [ "$(age_of "$last")" -lt $((WEEK + 3 * 86400)) ] || alert "The weekly backup is overdue because this Mac has been offline."
    return 0
  fi
  touch "$AGT_HOME/last-attempt"
  if ! docker info >/dev/null 2>&1; then
    open -ga Docker || true
    for _ in $(seq 1 60); do
      ! docker info >/dev/null 2>&1 || break
      sleep 5
    done
  fi
  if BACKUP_AUTO=1 caffeinate -i bash "$AGT_HOME/scripts/backup.sh" >"$LOG" 2>&1; then
    rm -f "$AGT_HOME/last-attempt" "$AGT_HOME/last-alert"
    if grep -q '^NOTE:' "$LOG"; then alert "The backup was saved, but the website has changed since automatic backups were set up. In the project folder, run: pnpm backup:auto on"; else notify "Backup saved on your Mac and in Google Drive."; fi
  elif grep -q 'Another backup is running' "$LOG"; then
    rm -f "$AGT_HOME/last-attempt"
  else
    alert "The weekly backup had a problem. $(grep -h 'BACKUP PROBLEM' "$LOG" | cut -c17-) It will try again later."
  fi
}

case "${1:-}" in
on) turn_on ;;
off)
  launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
  rm -f "$PLIST"
  echo "Automatic backup is OFF. Your backups and the saved password are still there."
  ;;
status) status ;;
run) run_if_due ;;
*) fail "Use: pnpm backup:auto on, status or off" ;;
esac
