#!/usr/bin/env bash
# Recipe app setup script.
# Run it from inside your cloned Recipe_app folder:   bash setup.sh
# It creates two folders:
#   app/      the Expo (React Native) phone app for iPhone + Android
#   backend/  a small Node server that asks Claude for recipes
set -euo pipefail

echo "== Checking tools =="
command -v node >/dev/null || { echo "Node.js is missing. Install it from https://nodejs.org (LTS) and run this again."; exit 1; }
command -v git  >/dev/null || { echo "git is missing. Run: xcode-select --install"; exit 1; }
node -v

if [ ! -d .git ]; then
  echo "Run this from inside your Recipe_app folder (the one with the .git folder)."; exit 1
fi

echo "== Creating the phone app in ./app =="
if [ ! -d app ]; then
  npx --yes create-expo-app@latest app --template blank-typescript
else
  echo "app/ already exists, skipping create"
fi

cd app
echo "== Installing app libraries =="
npx expo install expo-auth-session expo-crypto expo-web-browser expo-secure-store \
  @react-native-async-storage/async-storage expo-linking
mkdir -p src

echo "== Giving the app a link name (reciperapp://) for Fuelin sign-in =="
node -e '
const fs=require("fs");const j=JSON.parse(fs.readFileSync("app.json","utf8"));
j.expo.scheme="reciperapp"; j.expo.name="Recipe App";
fs.writeFileSync("app.json",JSON.stringify(j,null,2)+"\n");'
cd ..

echo "== Creating the backend in ./backend =="
mkdir -p backend
cd backend
[ -f package.json ] || npm init -y >/dev/null
npm install @anthropic-ai/sdk zod express cors
npm install -D tsx typescript @types/express @types/cors @types/node
[ -f .env ] || echo "ANTHROPIC_API_KEY=put-your-key-here" > .env
cd ..

echo "== Keeping secrets out of GitHub =="
touch .gitignore
for p in "node_modules/" ".env" "backend/.env" ".expo/"; do
  grep -qxF "$p" .gitignore || echo "$p" >> .gitignore
done

echo
echo "Done. Next: follow Step 1 in BUILD_GUIDE.md to run the app on your phone."
