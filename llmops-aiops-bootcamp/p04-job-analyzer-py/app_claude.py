import os
import streamlit as st
from src.core.agents_claude import ResumeAnalysisAgent
from src.ui.ui_claude import JobAnalyzerUIClaude

st.set_page_config(
    page_title="Job analyzer",
    layout="wide"
)


class JobAnalyzerApp:
    def __init__(self):
        self.ui = JobAnalyzerUIClaude()
        self.agent = ResumeAnalysisAgent()

    def run(self):
        self.ui.header()

        provider, env_name, api_key = self.ui.sidebar()
        if not api_key:
            st.warning(f"Please enter the {env_name} first")
            st.stop()

        os.environ[env_name] = api_key
        os.environ["LLM_PROVIDER"] = provider

        resume = self.ui.upload_resume()
        jd = self.ui.upload_jd()

        if st.button("Analyze Resume and JD"):
            if not resume or not jd:
                st.error("Please upload both Resume and JD")
                st.stop()

            with st.spinner("Analyzing Resume...."):
                result = self.agent.analyze(resume, jd)
                self.ui.show_results(result)


if __name__ == "__main__":
    JobAnalyzerApp().run()
