// Same settings as services/gateway/models.py, read from environment variables.
// In Kubernetes they come from the app-secrets Secret and the app-config ConfigMap (envFrom).
export const settings = {
  githubWebhookSecret: process.env.GITHUB_WEBHOOK_SECRET ?? "",
  webhookServiceUrl: process.env.WEBHOOK_SERVICE_URL ?? "http://webhook:8001",
  port: Number(process.env.PORT ?? 8000),
};
