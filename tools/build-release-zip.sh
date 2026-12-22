#!/usr/bin/env bash
# Builds a zip that WordPress can install as it is (Plugins > Add New Plugin >
# Upload Plugin). The zip holds one folder, ham-widgets/, with the plugin's own
# files only, and the given version written into the plugin header.
#
#   tools/build-release-zip.sh 2026.12.18 dist
#
# Writes dist/ham-widgets-2026.12.18.zip and prints its path.
set -euo pipefail

version="${1:?usage: build-release-zip.sh VERSION OUTDIR}"
outdir="${2:?usage: build-release-zip.sh VERSION OUTDIR}"

if ! [[ "$version" =~ ^[0-9A-Za-z.+-]+$ ]]; then
	echo "Version may only use letters, digits, dots, plus and minus: $version" >&2
	exit 1
fi

root="$(cd "$(dirname "$0")/.." && pwd)"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT

mkdir -p "$stage/ham-widgets"
# Everything except development files.
(
	cd "$root"
	tar --exclude-vcs \
		--exclude='./.github' \
		--exclude='./tests' \
		--exclude='./tools' \
		--exclude='./docs' \
		--exclude='./node_modules' \
		--exclude='./vendor' \
		--exclude='./dist' \
		--exclude='./docker-compose.yml' \
		--exclude='./uploads.ini' \
		--exclude='./README.md' \
		--exclude='./.gitignore' \
		--exclude='./.gitattributes' \
		--exclude='*.zip' \
		--exclude='.DS_Store' \
		-cf - .
) | tar -xf - -C "$stage/ham-widgets"

main="$stage/ham-widgets/ham-widgets.php"
sed -i -E \
	-e "s/^( \* Version:[[:space:]]+).*/\1${version}/" \
	-e "s/define\( 'HAMW_VERSION', '[^']*' \);/define( 'HAMW_VERSION', '${version}' );/" \
	"$main"
grep -q "^ \* Version: *${version}\$" "$main" || { echo "Version header not stamped" >&2; exit 1; }
grep -q "define( 'HAMW_VERSION', '${version}' );" "$main" || { echo "Version constant not stamped" >&2; exit 1; }

mkdir -p "$outdir"
zip_path="$(cd "$outdir" && pwd)/ham-widgets-${version}.zip"
rm -f "$zip_path"
(cd "$stage" && zip -qrX "$zip_path" ham-widgets)
echo "$zip_path"
