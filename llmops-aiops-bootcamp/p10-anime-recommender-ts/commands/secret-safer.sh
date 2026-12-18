# Not in the video: create the same Secret without the keys landing in your shell history
read -rsp "Groq API key: " GROQ && echo
kubectl create secret generic llmops-secrets --from-literal=GROQ_API_KEY="$GROQ"
unset GROQ
kubectl get secret llmops-secrets      # shows the key NAMES and sizes, not the values
