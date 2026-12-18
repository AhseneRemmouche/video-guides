import os
import streamlit as st

from src.ui.ui import JobAnalyzerUI


class JobAnalyzerUIClaude(JobAnalyzerUI):
    """Same page as the course UI; only the sidebar and the uploaders change."""

    def sidebar(self):
        with st.sidebar:
            st.header("API Key configuration")
            provider = st.radio("Model", ["Claude", "Gemini"], horizontal=True)
            env_name = "ANTHROPIC_API_KEY" if provider == "Claude" else "GOOGLE_API_KEY"
            typed = st.text_input(f"{provider} API Key Here", type="password")
            # A key typed in the sidebar wins; otherwise use the one from .env (if any).
            return provider.lower(), env_name, typed or os.getenv(env_name, "")

    def upload_resume(self):
        st.subheader("Upload Resume")
        return st.file_uploader("Upload your Resume here", type=["pdf", "txt"])

    def upload_jd(self):
        st.subheader("Upload Job Description")
        return st.file_uploader("Upload your Job Description here", type=["pdf", "txt"])
