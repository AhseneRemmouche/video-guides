FROM tensorzero/gateway:2026.6.0
COPY tensorzero-claude/tensorzero.toml /app/config/tensorzero.toml
COPY tensorzero-claude/templates/ /app/config/templates/
CMD ["--config-file", "/app/config/tensorzero.toml"]
