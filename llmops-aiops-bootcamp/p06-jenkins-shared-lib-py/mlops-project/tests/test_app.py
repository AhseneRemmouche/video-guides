"""Local checks for the Flask app (not in the video).

Run after the training pipeline has written artifacts/models/model.pkl and artifacts/processed/scaler.pkl:
    uv run pytest -q
"""
import application

# The values the presenter types into the form in lecture 74 (Operation_Mode 0 = Active).
VIDEO_INPUT = {
    "Operation_Mode": "0", "Temperature_C": "25", "Vibration_Hz": "25", "Power_Consumption_kW": "100",
    "Network_Latency_ms": "12", "Packet_Loss_%": "21", "Quality_Control_Defect_Rate_%": "10",
    "Production_Speed_units_per_hr": "450", "Predictive_Maintenance_Score": "20", "Error_Rate_%": "11",
    "Year": "2024", "Month": "5", "Day": "5", "Hour": "0",
}


def client():
    application.app.config["TESTING"] = True
    return application.app.test_client()


def test_form_lists_all_14_features():
    page = client().get("/").get_data(as_text=True)
    assert page.count("<input") == 14
    for name in application.FEATURES:
        assert f'name="{name}"' in page


def test_prediction_is_one_of_the_three_labels():
    page = client().post("/", data=VIDEO_INPUT).get_data(as_text=True)
    assert any(f"Prediction : {label}" in page for label in ("High", "Low", "Medium"))


def test_text_instead_of_number_shows_the_error_in_the_page():
    bad = dict(VIDEO_INPUT, Temperature_C="hot")
    page = client().post("/", data=bad).get_data(as_text=True)
    assert "Prediction : Error : could not convert string to float" in page
