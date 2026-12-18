"""Write a small synthetic artifacts/raw/data.csv with the same 13 columns as the course dataset.

Not in the video. The real file (100,000 rows, about 20 MB) comes with the course: Udemy lecture 69
resources (DATASET/data.csv) or the course repo github.com/data-guru0/MLOPS-Project-Code
(artifacts/raw/data.csv). Use this script only to try the pipeline without downloading it.

Run from the project folder:  uv run python scripts/make_sample_data.py [rows]
"""
import os
import sys

import numpy as np
import pandas as pd

rows = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
rng = np.random.default_rng(42)

df = pd.DataFrame({
    "Timestamp": pd.date_range("2024-01-01", periods=rows, freq="min").astype(str),
    "Machine_ID": rng.integers(1, 51, rows),
    "Operation_Mode": rng.choice(["Active", "Idle", "Maintenance"], rows, p=[0.7, 0.2, 0.1]),
    "Temperature_C": rng.uniform(30, 90, rows),
    "Vibration_Hz": rng.uniform(0.1, 5, rows),
    "Power_Consumption_kW": rng.uniform(1.5, 10, rows),
    "Network_Latency_ms": rng.uniform(1, 50, rows),
    "Packet_Loss_%": rng.uniform(0, 5, rows),
    "Quality_Control_Defect_Rate_%": rng.uniform(0, 10, rows),
    "Production_Speed_units_per_hr": rng.uniform(50, 500, rows),
    "Predictive_Maintenance_Score": rng.uniform(0, 1, rows),
    "Error_Rate_%": rng.uniform(0, 15, rows),
})

# Like the real data, the label depends mostly on the error rate and the production speed.
err, speed = df["Error_Rate_%"], df["Production_Speed_units_per_hr"]
df["Efficiency_Status"] = np.where((err < 2.5) & (speed > 250), "High",
                          np.where((err < 6) & (speed > 150), "Medium", "Low"))

os.makedirs("artifacts/raw", exist_ok=True)
df.to_csv("artifacts/raw/data.csv", index=False)
print(f"wrote artifacts/raw/data.csv: {rows} rows")
print(df["Efficiency_Status"].value_counts().to_string())
