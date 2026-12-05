#!/bin/bash
# Instala o que o GM Stream precisa no Linux: mpv (toca as músicas) e yt-dlp (acha o áudio no YouTube).
set -e
if command -v apt >/dev/null; then
  sudo apt update
  sudo apt install -y mpv
  sudo apt install -y yt-dlp || { sudo apt install -y pipx && pipx install yt-dlp; }
elif command -v dnf >/dev/null; then
  sudo dnf install -y mpv yt-dlp
elif command -v pacman >/dev/null; then
  sudo pacman -S --needed mpv yt-dlp
else
  echo "Não reconheci o gerenciador de pacotes. Instale o mpv e o yt-dlp manualmente."; exit 1
fi
echo "Pronto: mpv e yt-dlp instalados."
