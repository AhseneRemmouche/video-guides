# Jenkins with the Docker CLI, Trivy and the AWS CLI already inside
FROM jenkins/jenkins:lts

USER root

# Docker CLI from Docker's own Debian repository (signed-by keyring: apt-key no longer exists on new Debian)
RUN apt-get update -y && \
    apt-get install -y ca-certificates curl gnupg unzip && \
    install -m 0755 -d /etc/apt/keyrings && \
    curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc && \
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian $(. /etc/os-release && echo $VERSION_CODENAME) stable" \
      > /etc/apt/sources.list.d/docker.list && \
    apt-get update -y && \
    apt-get install -y docker-ce-cli && \
    apt-get clean && rm -rf /var/lib/apt/lists/*

# Trivy (the course's 0.62.1 .deb is no longer downloadable; pick the current release from
# github.com/aquasecurity/trivy/releases)
ARG TRIVY_VERSION=0.77.0
RUN curl -fsSLO https://github.com/aquasecurity/trivy/releases/download/v${TRIVY_VERSION}/trivy_${TRIVY_VERSION}_Linux-64bit.deb && \
    dpkg -i trivy_${TRIVY_VERSION}_Linux-64bit.deb && rm trivy_${TRIVY_VERSION}_Linux-64bit.deb

# AWS CLI v2
RUN curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o awscliv2.zip && \
    unzip -q awscliv2.zip && ./aws/install && rm -rf aws awscliv2.zip

# Let the jenkins user use the mounted Docker socket (if you still get "permission denied", run the course's socket fix)
RUN groupadd -f docker && usermod -aG docker jenkins

USER jenkins
