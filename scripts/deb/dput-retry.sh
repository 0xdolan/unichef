#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Upload one signed .changes with dput, retrying when Launchpad refuses it (NFR-023).
#
#   scripts/deb/dput-retry.sh PPA CHANGES
#
# Launchpad's upload server sometimes answers "550 internal server error" to a second
# upload made straight after the first, which failed every resolute upload of 1.1.0-rc.1
# and -rc.2. dput sends the .changes last, so a refused upload is never processed and can
# be sent again. PPA_UPLOAD_TRIES (default 4) attempts are made, PPA_UPLOAD_WAIT seconds
# apart (default 60, doubling each time).
set -euo pipefail

die() { echo "dput-retry: $*" >&2; exit 1; }

(($# == 2)) || die "usage: dput-retry.sh PPA CHANGES"
ppa="$1" changes="$2"
tries="${PPA_UPLOAD_TRIES:-4}" wait="${PPA_UPLOAD_WAIT:-60}"
[[ "$tries" =~ ^[1-9][0-9]*$ ]] || die "PPA_UPLOAD_TRIES must be a positive integer."
[[ "$wait" =~ ^[0-9]+$ ]] || die "PPA_UPLOAD_WAIT must be a whole number of seconds."
[[ -f "$changes" ]] || die "$changes does not exist."

for ((i = 1; ; i++)); do
  # -f: a refused attempt may leave a .upload log that would make dput skip the next one.
  if ((i == 1)); then dput "$ppa" "$changes" && exit 0
  else dput -f "$ppa" "$changes" && exit 0
  fi
  ((i < tries)) || die "$(basename "$changes") was refused $tries times; giving up."
  echo "dput-retry: upload $i of $tries failed; retrying in ${wait}s." >&2
  sleep "$wait"
  wait=$((wait * 2))
done
