#!/data/data/com.termux/files/usr/bin/bash
set -e
cd "$(dirname "$0")"

trap 'echo; echo "Falhou. Se for erro de repositorio, rode: termux-change-repo"' ERR

echo "[1/5] Atualizando pacotes"
pkg update -y
pkg upgrade -y -o Dpkg::Options::="--force-confold"

echo "[2/5] Instalando Node.js, FFmpeg, Git e yt-dlp"
pkg install -y nodejs ffmpeg git python yt-dlp

echo "[3/5] Liberando acesso ao armazenamento"
[ -d "$HOME/storage" ] || termux-setup-storage || true

echo "[4/5] Conferindo as ferramentas"
for tool in node ffmpeg ffprobe yt-dlp; do
  command -v "$tool" >/dev/null 2>&1 && echo "  ok  $tool" || echo "  FALTA  $tool"
done

echo "[5/5] Instalando dependencias do bot"
npm install --no-audit --no-fund

echo
echo "Tudo pronto. Para iniciar:"
echo "  termux-wake-lock && npm start"
