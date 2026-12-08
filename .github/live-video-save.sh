#!/usr/bin/env bash
# 중계 영상 올린 기록(posted.json)과 영상(videos/)을 live-video 브랜치에 저장(live-video.yml). 배포 안 되게 vercel.json
cd "$RUNNER_TEMP/v"
rm -rf .git && git init -q && git checkout -q -b live-video
git config user.name autopost && git config user.email autopost@users.noreply.github.com
echo '{"git":{"deploymentEnabled":false}}' > vercel.json
git add -A && git commit -qm "중계 영상 기록" && git push -q -f "$REPO_URL" live-video || echo "기록 저장 실패"
