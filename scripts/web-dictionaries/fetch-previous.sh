#!/usr/bin/env bash
# Extracts the web build of the previous stable releases from their GitHub release archives,
# which hold the same files as the release images. Prints one directory per line.
# A release without dictasset.json was served without Use-As-Dictionary, so no browser holds
# its files as dictionaries and it is skipped. Printing nothing is valid: the build then only
# registers this release's files as dictionaries for the next one.
# Usage: fetch-previous.sh <archive name, e.g. signoz_linux_amd64> <destination>
set -euo pipefail

archive=$1
destination=$2
count=${HISTORY_COUNT:-2}
repository=${GITHUB_REPOSITORY:-SigNoz/signoz}
current=${GITHUB_REF_NAME:-$(git describe --tags --exact-match 2>/dev/null || true)}
base=${current%%-*}

if ! [[ $base =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "::warning::$current is not a release tag, building without previous releases" >&2
  exit 0
fi

tags=$(git tag --list 'v*' | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' || true)
previous=$(printf '%s\n' $tags "$base" | sort -uV | sed -n "/^${base//./\\.}\$/q;p" | tail -n "$count")

mkdir -p "$destination"
for tag in $previous; do
  download="$destination/$tag.download"
  if ! gh release download "$tag" --repo "$repository" --pattern "$archive.tar.gz" --dir "$download" >&2; then
    echo "::warning::no $archive.tar.gz in release $tag, building without it" >&2
    continue
  fi

  mkdir -p "$destination/$tag"
  if ! tar -xzf "$download/$archive.tar.gz" -C "$destination/$tag" --strip-components=2 "$archive/web" >&2; then
    echo "::warning::cannot extract web from $archive.tar.gz in release $tag, building without it" >&2
    rm -rf "$download" "$destination/$tag"
    continue
  fi
  rm -rf "$download"

  if [[ ! -f $destination/$tag/dictasset.json ]]; then
    echo "$tag has no dictasset.json, skipping it" >&2
    rm -rf "${destination:?}/$tag"
    continue
  fi

  echo "$destination/$tag"
done
