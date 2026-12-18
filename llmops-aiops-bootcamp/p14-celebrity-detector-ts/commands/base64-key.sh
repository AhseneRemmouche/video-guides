# Lecture 241: turn the service account key into one line of base64 (Git Bash, from the project root)
cat gcp-key.json | base64 -w 0

# macOS (its base64 has no -w option):
base64 -i gcp-key.json | tr -d '\n'
