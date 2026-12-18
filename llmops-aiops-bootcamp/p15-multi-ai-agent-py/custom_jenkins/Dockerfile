# Jenkins LTS with the Docker CLI, Python 3 and the AWS CLI baked in
FROM jenkins/jenkins:lts

USER root

# Docker CLI from Docker's apt repository, with a keyring (apt-key no longer exists)
RUN apt-get update -y && \
    apt-get install -y ca-certificates curl gnupg unzip python3 python3-pip && \
    install -m 0755 -d /etc/apt/keyrings && \
    curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc && \
    chmod a+r /etc/apt/keyrings/docker.asc && \
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian $(. /etc/os-release && echo $VERSION_CODENAME) stable" > /etc/apt/sources.list.d/docker.list && \
    apt-get update -y && \
    apt-get install -y docker-ce-cli docker-buildx-plugin && \
    ln -sf /usr/bin/python3 /usr/bin/python && \
    apt-get clean && rm -rf /var/lib/apt/lists/*

# AWS CLI v2 (lecture 254 installs it by hand inside the running container)
RUN curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-$(uname -m).zip" -o /tmp/awscliv2.zip && \
    unzip -q /tmp/awscliv2.zip -d /tmp && /tmp/aws/install && rm -rf /tmp/aws /tmp/awscliv2.zip

# Let the jenkins user use the Docker socket mounted from the host
RUN groupadd -f docker && \
    usermod -aG docker jenkins

USER jenkins
