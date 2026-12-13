#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1 || {
  echo '请先安装 Docker Engine 和 Docker Compose v2。' >&2
  exit 1
}
dc() {
  docker compose --env-file .hosting/settings.env -f compose.yaml -f compose.https.yaml "$@"
}
case "${1:-start}" in
  stop|logs|status)
    test -f .hosting/settings.env || { echo '尚未部署，请先运行 sh deploy.sh'; exit 1; }
    case "$1" in
      stop) dc stop ;;
      logs) dc logs --tail=50 ;;
      status) dc ps ;;
    esac
    exit 0 ;;
  start|password) ;;
  *) echo '用法：sh deploy.sh [start|status|logs|stop|password]'; exit 1 ;;
esac
docker info >/dev/null 2>&1 || { echo 'Docker 服务不可用，请检查服务和当前账户权限。'; exit 1; }
mkdir -p .hosting
if [ ! -f .hosting/settings.env ]; then
  printf '输入已经解析到这台服务器的域名（例如 game.example.org，不含 https://）: '
  read -r domain
  printf '%s\n' "$domain" | grep -Eq '^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$' || { echo '域名格式不正确'; exit 1; }
  printf '只允许一个团在线，其他团排队？[y/N] '
  read -r answer
  case "$answer" in y|Y) queue=1 ;; *) queue=0 ;; esac
  printf 'GAME_DOMAIN=%s\nRPG_TRIAL_QUEUE=%s\nGAME_PORT=18787\n' "$domain" "$queue" > .hosting/settings.env
fi
if [ ! -s .hosting/access.conf ] || [ "${1:-}" = password ]; then
  pass=$(od -An -N12 -tx1 /dev/urandom | tr -d ' \n')
  test "${#pass}" = 24 || exit 1
  hash=$(printf '%s' "$pass" | docker run --rm -i caddy:2-alpine caddy hash-password)
  case "$hash" in '$2'*) ;; *) echo '未能创建访问口令'; exit 1 ;; esac
  printf 'party %s\n' "$hash" > .hosting/access.conf
  printf '请私下保存网站登录信息，仅显示一次。\n用户名 party\n访问口令 %s\n' "$pass"
  unset pass hash
fi
dc config --quiet
dc up -d --build --wait --wait-timeout 120
dc exec -T gateway caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
printf '容器已启动。证书签发可能需要几分钟。请访问 https://%s/\n' "$(sed -n 's/^GAME_DOMAIN=//p' .hosting/settings.env)"
