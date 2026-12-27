#!/bin/bash
# Football Memories: run a job on the MacBook instead of the mini (docs/system/rules/97-compute-priority.md).
#
#   on-macbook.sh [--sync PATH]... [--json PATH]... -- COMMAND [ARG]...
#
# Runs COMMAND on the MacBook in the folder you are in here, at full priority, and returns its output
# and exit code. --sync copies a folder or file there first, to the same path; --json copies only its
# .json files (a match's results without the film). Nothing is deleted on either Mac, and nothing comes
# back but the output: have COMMAND print its result, or copy the file back yourself.
#
# The app checkout has no place at the top of the MacBook's home (rule 95), so ~/Football Memories is
# ~/Football-Memories-Workspace/on-macbook/Football Memories there. Every other path is the same.
# Node and Homebrew are there; uv and this project's Python are not.
#
# Tested by backend/tests/test_on_macbook.py. FM_SSH and FM_RSYNC are for the tests. Bash 3.2 safe.
set -eu

host="simon@192.168.5.3"
key="$HOME/.ssh/football_video_node"
ssh="${FM_SSH:-/usr/bin/ssh}"
rsync="${FM_RSYNC:-/usr/bin/rsync}"
app="$HOME/Football Memories"

usage() { echo "usage: on-macbook.sh [--sync PATH]... [--json PATH]... -- COMMAND [ARG]..." >&2; exit 2; }

there() {
  case "$1" in
    "$app" | "$app"/*) printf '%s' "$HOME/Football-Memories-Workspace/on-macbook/Football Memories${1#"$app"}" ;;
    *) printf '%s' "$1" ;;
  esac
}

far() { "$ssh" -i "$key" -o BindAddress=192.168.5.2 -o ConnectTimeout=10 -o BatchMode=yes "$host" "$1"; }

kinds=() paths=()
while [ $# -gt 0 ]; do
  case "$1" in
    --sync | --json)
      [ $# -ge 2 ] && [ -e "$2" ] || usage
      full="$(cd "$(dirname "$2")" && pwd -P)/$(basename "$2")"
      [ -d "$2" ] && full="$(cd "$2" && pwd -P)"
      case "$full/" in
        "$HOME/Football-Video-Node/"* | "$HOME/Football-Analytics-Store/"* | "$HOME/")
          echo "on-macbook: $full is live on the MacBook, not copied" >&2; exit 2 ;;
        "$HOME"/*) ;;
        *) echo "on-macbook: only folders in your home are copied" >&2; exit 2 ;;
      esac
      kinds+=("$1") paths+=("$full")
      shift 2 ;;
    --) shift; break ;;
    *) usage ;;
  esac
done
[ $# -gt 0 ] || usage

i=0
while [ "$i" -lt "${#paths[@]}" ]; do
  from="${paths[$i]}" to="$(there "${paths[$i]}")" only=()
  [ "${kinds[$i]}" = "--json" ] && only=(--include='*/' --include='*.json' --exclude='*')
  folder="$to"
  [ -d "$from" ] && from="$from/" to="$to/" || folder="$(dirname "$to")"
  far "mkdir -p $(printf '%q' "$folder")"
  "$rsync" -a --exclude=.git --exclude=.venv --exclude='.env*' ${only[@]+"${only[@]}"} \
    -e "$ssh -i $key -o BindAddress=192.168.5.2 -o BatchMode=yes" "$from" "$host:$(printf '%q' "$to")"
  i=$((i + 1))
done

command="$(printf '%q ' "$@")"
far "cd $(printf '%q' "$(there "$(pwd -P)")") && PATH=/opt/homebrew/bin:\$PATH $command"
