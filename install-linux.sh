#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

NODE_MAJOR=22

trap 'echo; echo "A instalacao falhou. Veja a mensagem acima."' ERR

if [ "$(id -u)" -eq 0 ]; then
  SUDO=""
else
  if ! command -v sudo >/dev/null 2>&1; then
    echo "Rode como root ou instale o sudo."
    exit 1
  fi
  SUDO="sudo"
fi

if command -v apt-get >/dev/null 2>&1; then
  PM="apt"
elif command -v dnf >/dev/null 2>&1; then
  PM="dnf"
elif command -v pacman >/dev/null 2>&1; then
  PM="pacman"
else
  echo "Gerenciador de pacotes nao suportado."
  echo "Instale manualmente: Node.js 20+, FFmpeg, Git, Python 3 e yt-dlp. Depois rode: npm install"
  exit 1
fi

node_ok() {
  command -v node >/dev/null 2>&1 && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ]
}

echo "[1/5] Instalando FFmpeg, Git, Python e curl ($PM)"
case "$PM" in
  apt)
    $SUDO apt-get update -y
    $SUDO apt-get install -y curl ca-certificates git ffmpeg python3 python3-pip
    ;;
  dnf)
    $SUDO dnf install -y curl git python3 python3-pip
    $SUDO dnf install -y ffmpeg-free || $SUDO dnf install -y ffmpeg
    ;;
  pacman)
    $SUDO pacman -Sy --noconfirm --needed curl git ffmpeg python python-pip nodejs npm
    ;;
esac

echo "[2/5] Verificando o Node.js"
if node_ok; then
  echo "Node.js $(node -v) ok"
else
  echo "Instalando o Node.js $NODE_MAJOR"
  case "$PM" in
    apt)
      curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | $SUDO -E bash -
      $SUDO apt-get install -y nodejs
      ;;
    dnf)
      curl -fsSL "https://rpm.nodesource.com/setup_${NODE_MAJOR}.x" | $SUDO bash -
      $SUDO dnf install -y nodejs
      ;;
    pacman)
      $SUDO pacman -S --noconfirm --needed nodejs npm
      ;;
  esac
fi

if ! node_ok; then
  echo "Nao consegui instalar o Node.js 20 ou mais novo."
  exit 1
fi

echo "[3/5] Instalando o yt-dlp (atualizado)"
if [ "$PM" = "pacman" ]; then
  $SUDO pacman -S --noconfirm --needed yt-dlp || true
fi
if ! command -v yt-dlp >/dev/null 2>&1; then
  $SUDO python3 -m pip install -U --break-system-packages yt-dlp 2>/dev/null \
    || python3 -m pip install -U --user --break-system-packages yt-dlp 2>/dev/null \
    || $SUDO python3 -m pip install -U yt-dlp \
    || echo "AVISO: nao consegui instalar o yt-dlp. Instale manualmente (pip install -U yt-dlp)."
fi
export PATH="$HOME/.local/bin:$PATH"

echo "[4/5] Conferindo as ferramentas"
for tool in node ffmpeg ffprobe yt-dlp; do
  command -v "$tool" >/dev/null 2>&1 && echo "  ok  $tool" || echo "  FALTA  $tool"
done
ffmpeg -hide_banner -encoders 2>/dev/null | grep -q libwebp || echo "AVISO: seu FFmpeg nao tem o encoder libwebp (figurinhas nao vao funcionar)."
ffmpeg -hide_banner -encoders 2>/dev/null | grep -q libopus || echo "AVISO: seu FFmpeg nao tem o encoder libopus (figurinhas com audio nao vao funcionar)."

echo "[5/5] Instalando as dependencias do bot"
npm install --no-audit --no-fund

echo
echo "Tudo pronto. Para iniciar:"
echo "  npm start"
echo "Se o yt-dlp mostrou FALTA, instale com: pip install -U yt-dlp"
