def call(String kubeconfigCredId, String deploymentName) {
    echo "Restarting ${deploymentName} so its pods pull the new :latest image..."
    kubeconfig(credentialsId: kubeconfigCredId, serverUrl: "") {
        sh """
        kubectl rollout restart deployment/${deploymentName}
        kubectl rollout status deployment/${deploymentName} --timeout=180s
        """
    }
}
