#!/data/data/com.termux/files/usr/bin/bash
set -e
cd "$(dirname "$0")"

trap 'echo; echo "Falhou. Se for erro de repositorio, rode: termux-change-repo"' ERR

echo "[1/4] Atualizando pacotes"
pkg update -y
pkg upgrade -y -o Dpkg::Options::="--force-confold"

echo "[2/4] Instalando Node.js, FFmpeg e Git"
pkg install -y nodejs ffmpeg git

echo "[3/4] Liberando acesso ao armazenamento"
[ -d "$HOME/storage" ] || termux-setup-storage || true

echo "[4/4] Instalando dependencias do bot"
npm install --no-audit --no-fund

echo
echo "Tudo pronto. Para iniciar:"
echo "  termux-wake-lock && npm start"
