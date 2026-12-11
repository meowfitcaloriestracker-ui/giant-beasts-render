# Cartoon shorts — cloud render (cartoon-audio-short kit)

Each `cartoon/jobs/<id>/` is a full episode project from the cartoon-short-kit (web/, tools, voice mixes, subtitles, outros, job.json).
Pushing a job (or Actions → cartoon → Run workflow → job id) renders the frames on 16 runners in parallel
(three.js + Chromium SwiftShader, CPU), then assembles every language (captions, mix, outro) and publishes a Release.
Frames are NOT committed; only the inputs are.
