#!/usr/bin/env bash
# 중계 기록(state.json)과 도착 영상(videos/)을 live-log 브랜치에 저장(flight-live.yml). 배포는 안 일어나게 vercel.json
set -e
cd "$RUNNER_TEMP/l"
rm -rf .git && git init -q && git checkout -q -b live-log
git config user.name autopost && git config user.email autopost@users.noreply.github.com
echo '{"git":{"deploymentEnabled":false}}' > vercel.json
git add -A && git commit -qm "중계 기록" && git push -q -f "$REPO_URL" live-log || echo "기록 저장 실패"
