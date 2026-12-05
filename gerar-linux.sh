#!/bin/bash
# Gera o pacote do GM Stream para Linux (AppImage e .deb) na pasta dist/.
set -e
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Instale o Node.js 18 ou mais novo primeiro (https://nodejs.org)."; exit 1; }
npm install
npm run dist:linux
echo "Pronto. Os arquivos estão na pasta dist/."
