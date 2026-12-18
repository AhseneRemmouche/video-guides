# Run on the GCP VM (lecture 208). Use YOUR repository URL, e-mail and GitHub user name.
git clone https://github.com/<your-github-user>/<your-repo>.git
cd <your-repo>
ls                              # Dockerfile, app.py, the five YAML files ...

git config --global user.email "you@example.com"
git config --global user.name "your-github-user"

# Later, after a change pushed from your laptop:
git pull origin main
# When you push from the VM: Username = your GitHub user name,
# Password = a personal access token (classic, scope "repo"); nothing appears while you paste it.
