# Common environment for scripts/*.sh. Source it; do not run it.
# Resolves the repo root from this file's location, so callers work from any cwd.

SERP_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SERP_BACKEND="$SERP_ROOT/backend"
SERP_FRONTEND="$SERP_ROOT/frontend"
SERP_LOG_DIR="${SERP_LOG_DIR:-$HOME/tools/serp-logs}"

# JDK 17 + Maven 3.8.8 (same as .claude/settings.local.json and serp-logs/start-backend.ps1).
# Only fill in what is missing, so an explicit environment still wins.
if [ -z "${JAVA_HOME:-}" ] || [ ! -x "$(cygpath -u "$JAVA_HOME" 2>/dev/null || echo "$JAVA_HOME")/bin/java" ]; then
  for jdk in "/c/Program Files/Eclipse Adoptium"/jdk-17*; do
    [ -x "$jdk/bin/java" ] && JAVA_HOME="$(cygpath -w "$jdk")" && break
  done
fi
export JAVA_HOME
JAVA_BIN_POSIX="$(cygpath -u "$JAVA_HOME")/bin"
MAVEN_BIN_POSIX="$HOME/tools/apache-maven-3.8.8/bin"
case ":$PATH:" in *":$JAVA_BIN_POSIX:"*) ;; *) PATH="$JAVA_BIN_POSIX:$PATH" ;; esac
case ":$PATH:" in *":$MAVEN_BIN_POSIX:"*) ;; *) PATH="$MAVEN_BIN_POSIX:$PATH" ;; esac
export PATH

# Node 26: vitest needs this or localStorage errors fail every test (see HANDOFF).
export NODE_OPTIONS="${NODE_OPTIONS:-} --no-experimental-webstorage"

serp_log() { printf '[%s] %s\n' "$(date +%H:%M:%S)" "$*"; }
