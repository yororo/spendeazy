#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
repo_root=$(pwd -P)

fail() {
  printf '%s\n' "$*" >&2
  exit 1
}

case ${1:-} in
  -h|--help)
    printf 'Usage: bash scripts/stop-mobile.sh\nStop the local mobile stack started by scripts/start-mobile.sh (launcher, Expo/Metro, API, Android emulator, and PostgreSQL).\n'
    exit 0 ;;
  '') (( $# == 0 )) || fail 'Usage: bash scripts/stop-mobile.sh' ;;
  *) fail 'Usage: bash scripts/stop-mobile.sh' ;;
esac

api_port=3000
if command -v node >/dev/null 2>&1; then
  api_port=$(node -e '
    const fs = require("node:fs");
    if (fs.existsSync("api/.env.local")) process.loadEnvFile("api/.env.local");
    console.log(process.env.PORT?.trim() || "3000");
  ')
fi
metro_port=8081

stop_windows_processes() {
  local repo_root_win
  repo_root_win=$(pwd -W | tr '/' '\\')
  REPO_ROOT_WIN="$repo_root_win" powershell.exe -NoProfile -Command '
    $root = [regex]::Escape($env:REPO_ROOT_WIN)
    $rootFwd = [regex]::Escape($env:REPO_ROOT_WIN.Replace("\", "/"))
    $apiPattern = "(?i)($root|$rootFwd)[\\/]api([\\/]|$|\s|`"|'\'')"
    $mobilePattern = "(?i)($root|$rootFwd)[\\/]mobile-app([\\/]|$|\s|`"|'\'')"
    $launcherPattern = "(?i)scripts[\\/]start-mobile\.sh"

    $procs = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name, CommandLine
    $byId = @{}
    foreach ($p in $procs) { $byId[[int]$p.ProcessId] = $p }

    $ancestors = New-Object "System.Collections.Generic.HashSet[int]"
    $cur = $PID
    while ($cur -and $ancestors.Add($cur)) {
      if ($byId.ContainsKey($cur)) { $cur = [int]$byId[$cur].ParentProcessId } else { break }
    }

    $targets = @()
    foreach ($p in $procs) {
      $procId = [int]$p.ProcessId
      if ($ancestors.Contains($procId)) { continue }
      $cmd = $p.CommandLine
      if ([string]::IsNullOrWhiteSpace($cmd)) { continue }

      if ($cmd -match $launcherPattern) {
        $targets += [pscustomobject]@{ Order = 1; Label = "launcher"; Pid = $procId }
      } elseif ($cmd -match $mobilePattern -and $cmd -match "(?i)(expo|metro)") {
        $targets += [pscustomobject]@{ Order = 2; Label = "Expo/Metro"; Pid = $procId }
      } elseif ($cmd -match $apiPattern -and $cmd -match "(?i)(nest|dist[\\/]main|start:dev)") {
        $targets += [pscustomobject]@{ Order = 3; Label = "API"; Pid = $procId }
      }
    }

    if ($targets.Count -eq 0) {
      Write-Output "OK   No running launcher, Expo/Metro, or API processes found for this checkout."
      exit 0
    }

    foreach ($t in ($targets | Sort-Object Order, Pid)) {
      if (-not (Get-Process -Id $t.Pid -ErrorAction SilentlyContinue)) { continue }
      Write-Output "Stopping $($t.Label) (PID $($t.Pid))."
      & taskkill.exe /PID $t.Pid /T /F 2>$null | Out-Null
    }
  ' | tr -d '\r'
}

stop_linux_processes() {
  local -A ancestors=()
  local cur=$$ ppid
  while [[ -n $cur && $cur != 0 && -z ${ancestors[$cur]:-} ]]; do
    ancestors[$cur]=1
    ppid=$(awk '/^PPid:/ { print $2 }' "/proc/$cur/status" 2>/dev/null || true)
    cur=$ppid
  done

  local pid cwd cmdline label
  local -a matched_pids=() matched_labels=()
  for proc_dir in /proc/[0-9]*; do
    pid=${proc_dir#/proc/}
    [[ -z ${ancestors[$pid]:-} ]] || continue
    [[ -r "$proc_dir/cmdline" ]] || continue
    cmdline=$(tr '\0' ' ' < "$proc_dir/cmdline" 2>/dev/null || true)
    [[ -n $cmdline ]] || continue
    cwd=$(readlink -f "$proc_dir/cwd" 2>/dev/null || true)

    label=
    if [[ $cmdline == *scripts/start-mobile.sh* ]] && [[ $cwd == "$repo_root"* || $cmdline == *"$repo_root"* ]]; then
      label='launcher'
    elif [[ ($cwd == "$repo_root/mobile-app"* || $cmdline == *"$repo_root/mobile-app"*) ]] && [[ $cmdline =~ (expo|metro) ]]; then
      label='Expo/Metro'
    elif [[ ($cwd == "$repo_root/api"* || $cmdline == *"$repo_root/api"*) ]] && [[ $cmdline =~ (nest|dist/main|start:dev) ]]; then
      label='API'
    fi

    if [[ -n $label ]]; then
      matched_pids+=("$pid")
      matched_labels+=("$label")
    fi
  done

  if (( ${#matched_pids[@]} == 0 )); then
    printf 'OK   No running launcher, Expo/Metro, or API processes found for this checkout.\n'
    return 0
  fi

  local i
  for i in "${!matched_pids[@]}"; do
    pid=${matched_pids[$i]}
    label=${matched_labels[$i]}
    if kill -0 "$pid" 2>/dev/null; then
      printf 'Stopping %s (PID %s).\n' "$label" "$pid"
      kill -TERM "$pid" 2>/dev/null || true
    fi
  done

  local deadline=$((SECONDS + 5)) alive=1
  while (( SECONDS < deadline )); do
    alive=0
    for pid in "${matched_pids[@]}"; do
      if kill -0 "$pid" 2>/dev/null; then
        alive=1
        break
      fi
    done
    (( alive == 0 )) && break
    sleep 1
  done

  for pid in "${matched_pids[@]}"; do
    if kill -0 "$pid" 2>/dev/null; then
      kill -KILL "$pid" 2>/dev/null || true
    fi
  done
}

stop_emulators() {
  if ! command -v adb >/dev/null 2>&1; then
    printf 'SKIP Android emulator: adb is missing from PATH.\n'
    return 0
  fi

  local serials=() serial deadline remaining
  mapfile -t serials < <(adb devices 2>/dev/null | tr -d '\r' | awk '$1 ~ /^emulator-/ { print $1 }')
  if (( ${#serials[@]} == 0 )); then
    printf 'OK   No Android emulator is running.\n'
    return 0
  fi

  for serial in "${serials[@]}"; do
    printf 'Stopping Android emulator %s.\n' "$serial"
    adb -s "$serial" emu kill >/dev/null 2>&1 || true
  done

  deadline=$((SECONDS + 15))
  while (( SECONDS < deadline )); do
    remaining=$(adb devices 2>/dev/null | tr -d '\r' | awk '$1 ~ /^emulator-/ { print $1 }')
    if [[ -z $remaining ]]; then
      printf 'OK   Android emulator stopped.\n'
      return 0
    fi
    sleep 1
  done

  printf 'WARN Android emulator did not exit within 15s: %s\n' "${remaining//$'\n'/, }" >&2
}

stop_postgres() {
  if ! command -v docker >/dev/null 2>&1; then
    printf 'SKIP PostgreSQL: docker is missing from PATH.\n'
    return 0
  fi

  local running
  if ! running=$(docker compose ps --status running --services 2>/dev/null | tr -d '\r'); then
    printf 'SKIP PostgreSQL: Docker daemon is unavailable.\n'
    return 0
  fi

  if [[ -z $running ]]; then
    printf 'OK   PostgreSQL is already stopped.\n'
    return 0
  fi

  docker compose stop
  printf 'OK   PostgreSQL stopped.\n'
}

check_port_free() {
  local label=$1 port=$2
  command -v node >/dev/null 2>&1 || return 0
  if ! node -e '
    const port = Number(process.argv[1]);
    const server = require("node:net").createServer();
    server.on("error", () => { process.exitCode = 1; });
    server.listen(port, () => server.close());
  ' "$port" 2>/dev/null; then
    printf 'WARN %s port %s is still in use by another process; left running.\n' "$label" "$port" >&2
  fi
}

if [[ $OSTYPE == msys* ]]; then
  stop_windows_processes
else
  stop_linux_processes
fi

stop_emulators
stop_postgres
check_port_free API "$api_port"
check_port_free Metro "$metro_port"

printf 'Mobile stack shutdown complete.\n'
