# In the jenkins-shared-library folder (it only contains vars/). Create a second empty repo first.
git init
git branch -M main
git remote add origin https://github.com/<your-github-user>/Jenkins-Shared-Library.git
git add .
git commit -m "commit"
git push -u origin main
