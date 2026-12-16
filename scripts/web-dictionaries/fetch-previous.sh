#!/usr/bin/env bash
# Extracts the web build of the previous stable releases from their GitHub release archives,
# which hold the same files as the release images. Prints one directory per line.
# Usage: fetch-previous.sh <archive name, e.g. signoz_linux_amd64> <destination>
set -euo pipefail

archive=$1
destination=$2
count=${HISTORY_COUNT:-2}
repository=${GITHUB_REPOSITORY:-SigNoz/signoz}
current=${GITHUB_REF_NAME:-$(git describe --tags --exact-match)}
base=${current%%-*}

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
  tar -xzf "$download/$archive.tar.gz" -C "$destination/$tag" --strip-components=2 "$archive/web"
  rm -rf "$download"
  echo "$destination/$tag"
done
