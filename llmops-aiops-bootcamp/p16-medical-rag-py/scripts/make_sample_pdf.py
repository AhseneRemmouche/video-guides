"""Create data/sample_medical_notes.pdf: a small stand-in for the course's medical encyclopedia.

The course uses a 10 MB medical encyclopedia PDF from the presenter's repository. This guide does not ship
that book. This script writes a short, original 3-page PDF with general health notes instead, so the
PDF loader, the chunking and the FAISS index can be tried on any computer.

Run from the project folder:  uv run python scripts/make_sample_pdf.py
"""
from pathlib import Path

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer

OUT = Path(__file__).resolve().parent.parent / "data" / "sample_medical_notes.pdf"

NOTICE = ("Educational sample text written for a programming course. It is general information, "
          "not medical advice. Always ask a qualified health professional about symptoms or treatment.")

TOPICS = [
    ("Common cold",
     "The common cold is a mild infection of the nose and throat caused by viruses, most often rhinoviruses. "
     "Typical symptoms are a runny or blocked nose, sneezing, a sore throat and a mild cough. Most colds get "
     "better on their own within seven to ten days. Rest, fluids and simple pain relief can ease the symptoms. "
     "Antibiotics do not work against viruses and are not used for an uncomplicated cold. Washing hands often "
     "helps to stop colds from spreading."),
    ("Influenza",
     "Influenza, or flu, is a viral infection of the airways. It usually starts suddenly with fever, muscle aches, "
     "tiredness, headache and a dry cough. Flu tends to make people feel more unwell than a cold. Most healthy "
     "people recover within one to two weeks, but older adults, young children, pregnant women and people with "
     "long-term conditions have a higher risk of complications such as pneumonia. A yearly vaccine lowers the "
     "chance of getting flu and of becoming seriously ill."),
    ("Type 2 diabetes",
     "Type 2 diabetes is a long-term condition in which the body does not respond well to insulin or does not "
     "make enough of it, so the level of glucose in the blood becomes too high. Common signs include feeling "
     "very thirsty, passing urine more often, tiredness and blurred vision, although many people have no "
     "symptoms at first. It is diagnosed with blood tests. Healthy eating, regular physical activity and weight "
     "management are the basis of care, and many people also need medicines. Good control lowers the risk of "
     "damage to the heart, kidneys, eyes and nerves."),
    ("High blood pressure",
     "High blood pressure, also called hypertension, means that the force of blood against the artery walls is "
     "too high over a long time. It rarely causes symptoms, so the only way to know is to have it measured. "
     "Untreated, it raises the risk of heart attack, stroke and kidney disease. Less salt, regular exercise, "
     "limiting alcohol, not smoking and keeping a healthy weight can lower blood pressure. Some people also "
     "need medicines that a doctor chooses and reviews over time."),
    ("Asthma",
     "Asthma is a long-term condition of the airways in the lungs. The airways become inflamed and narrow, which "
     "causes wheezing, shortness of breath, a tight chest and coughing. Triggers include colds, allergens such as "
     "pollen or dust, smoke, cold air and exercise. Treatment usually combines a preventer inhaler taken every "
     "day and a reliever inhaler for sudden symptoms. A written asthma action plan helps people know what to do "
     "when symptoms get worse. Severe attacks need urgent medical help."),
    ("Dehydration",
     "Dehydration happens when the body loses more water than it takes in, for example through hot weather, "
     "fever, vomiting or diarrhoea. Early signs are thirst, dark yellow urine, a dry mouth, tiredness and "
     "dizziness. Drinking water usually helps; oral rehydration solutions replace both water and salts after "
     "vomiting or diarrhoea. Babies, young children and older adults become dehydrated more quickly. Confusion, "
     "very little urine or fainting are warning signs that need medical attention."),
]


def main() -> None:
    styles = getSampleStyleSheet()
    story = [Paragraph("Sample health notes for the RAG chatbot", styles["Title"]),
             Paragraph(NOTICE, styles["Italic"]), Spacer(1, 12)]
    for i, (title, text) in enumerate(TOPICS):
        story += [Paragraph(title, styles["Heading2"]), Paragraph(text, styles["BodyText"]), Spacer(1, 10)]
        if i in (1, 3):  # two topics per page: 3 pages in total
            story.append(PageBreak())
    OUT.parent.mkdir(exist_ok=True)
    SimpleDocTemplate(str(OUT), pagesize=A4, title="Sample health notes", author="LLMOps guide").build(story)
    print(f"Wrote {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
