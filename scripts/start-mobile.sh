#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

fail() {
  printf '%s\n' "$*" >&2
  exit 1
}

case ${1:-} in
  -h|--help)
    printf 'Usage: bash scripts/start-mobile.sh [--rebuild]\nRun from Git Bash on Windows or Bash on Linux after first-time setup.\n'
    exit 0 ;;
  ''|--rebuild) (( $# <= 1 )) || fail 'Usage: bash scripts/start-mobile.sh [--rebuild]' ;;
  *) fail 'Usage: bash scripts/start-mobile.sh [--rebuild]' ;;
esac

for command in curl emulator npm npx; do
  command -v "$command" >/dev/null || fail "$command is missing from PATH. See first-time setup in docs/testing/LOCAL_TESTING.md."
done
bash scripts/android-preflight.sh

api_port=$(node -e 'process.loadEnvFile("api/.env.local"); console.log(process.env.PORT?.trim() || "3000")')
metro_port=8081
node -e '
  const server = require("node:net").createServer();
  server.on("error", () => {
    console.error("Metro port 8081 is unavailable. Stop the existing Metro session if you recognize it.");
    process.exitCode = 1;
  });
  server.listen(8081, () => server.close());
'

devices=$(adb devices)
if [[ $devices == *emulator-* ]]; then
  fail 'Stop the existing Android emulator before running this launcher.'
fi
avds=$(emulator -list-avds | tr -d '\r')
[[ -n $avds ]] || fail 'Create an Android AVD with a Google Play image before running this launcher.'
avd=${avds%%$'\n'*}
if [[ $'\n'$avds$'\n' == *$'\nPixel_10\n'* ]]; then
  avd=Pixel_10
fi

api_pid=
emulator_pid=
serial=
metro_check_pid=
stop_job() {
  local pid=$1 winpid
  [[ -n $pid ]] || return 0
  if [[ $OSTYPE == msys* ]]; then
    winpid=$(ps -p "$pid" | awk 'NR == 2 { print $4 }')
    if [[ -n $winpid ]]; then
      MSYS2_ARG_CONV_EXCL='*' taskkill.exe /PID "$winpid" /T /F >/dev/null 2>&1 || true
    fi
  else
    kill -- "-$pid" 2>/dev/null || true
  fi
}
cleanup() {
  stop_job "$metro_check_pid"
  stop_job "$api_pid"
  if [[ -n $serial ]]; then
    adb -s "$serial" emu kill >/dev/null 2>&1 || true
  fi
  stop_job "$emulator_pid"
}
set -m
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

wait_for() {
  local label=$1 timeout=$2 pid=$3 deadline
  shift 3
  deadline=$((SECONDS + timeout))
  until "$@"; do
    if [[ -n $pid ]] && ! kill -0 "$pid" 2>/dev/null; then
      fail "$label exited before it was ready. See the output above."
    fi
    (( SECONDS < deadline )) || fail "Timed out waiting for $label."
    sleep 2
  done
}

docker compose up -d --wait
docker compose ps
(cd api && npm run migration:run)
(cd api && exec npm run start:dev) &
api_pid=$!
wait_for API 120 "$api_pid" curl --fail --silent --max-time 2 --output /dev/null "http://127.0.0.1:$api_port/health"

printf 'Starting Android AVD %s.\n' "$avd"
emulator -avd "$avd" &
emulator_pid=$!
emulator_ready() {
  local ready_serial
  ready_serial=$(adb devices | tr -d '\r' | awk '$1 ~ /^emulator-/ && $2 == "device" { print $1; exit }')
  [[ -n $ready_serial ]] || return 1
  serial=$ready_serial
  [[ $(adb -s "$serial" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r') == 1 ]]
}
wait_for 'Android emulator' 300 "$emulator_pid" emulator_ready
adb -s "$serial" reverse "tcp:$metro_port" "tcp:$metro_port"
export ANDROID_SERIAL="$serial"
if [[ $OSTYPE == msys* ]]; then
  export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--dns-result-order=ipv4first"
fi

cd mobile-app
npm run statement-import:prepare
metro_ready() {
  [[ $(curl --fail --silent --max-time 2 "http://127.0.0.1:$metro_port/status") == packager-status:running ]]
}
check_metro() {
  wait_for Metro "$1" '' metro_ready
  printf 'Metro is ready. Startup is complete when the emulator shows sign-in or Home.\n'
}

# Keep Expo in the foreground for reloads and Ctrl+C.
if [[ ${1:-} == --rebuild ]] || ! adb -s "$serial" shell pm path com.seyfsasy.spendeazymobile | tr -d '\r' | grep -q '^package:'; then
  check_metro 900 &
  metro_check_pid=$!
  npx expo run:android --device "$serial" --port "$metro_port"
else
  check_metro 120 &
  metro_check_pid=$!
  npx expo start --dev-client --localhost --android --port "$metro_port"
fi
