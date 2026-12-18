from flask import Flask,render_template,request,session,redirect,url_for
from app.components.retriever import create_qa_chain
from dotenv import load_dotenv
from functools import lru_cache
import os

load_dotenv()

app = Flask(__name__)
app.secret_key = os.environ.get("FLASK_SECRET_KEY") or os.urandom(24)

from markupsafe import Markup, escape
def nl2br(value):
    return escape(value).replace("\n", Markup("<br>\n"))

app.jinja_env.filters['nl2br'] = nl2br

@lru_cache(maxsize=1)
def get_qa_chain():
    qa_chain = create_qa_chain()
    if qa_chain is None:
        get_qa_chain.cache_clear()          # try again on the next question
        raise Exception("QA chain could not be created (LLM or VectorStore issue)")
    return qa_chain

@app.route("/" , methods=["GET","POST"])
def index():
    if "messages" not in session:
        session["messages"]=[]

    if request.method=="POST":
        user_input = request.form.get("prompt")

        if user_input:
            messages = session["messages"]
            messages.append({"role" : "user" , "content":user_input})
            session["messages"] = messages

            try:
                qa_chain = get_qa_chain()
                response = qa_chain.invoke({"query" : user_input})
                result = response.get("result" , "No response")

                messages.append({"role" : "assistant" , "content" : result})
                session["messages"] = messages

            except Exception as e:
                error_msg = f"Error : {str(e)}"
                return render_template("index.html" , messages = session["messages"] , error = error_msg)

        return redirect(url_for("index"))
    return render_template("index.html" , messages=session.get("messages" , []))

@app.route("/clear")
def clear():
    session.pop("messages" , None)
    return redirect(url_for("index"))

if __name__=="__main__":
    app.run(host="0.0.0.0" , port=5000 , debug=False , use_reloader = False)
