"""Validate the fixed ten-student seed. Never overwrite the SQL with bulk samples."""
from pathlib import Path
import re
data = (Path(__file__).resolve().parents[1]/"database/03_seed_demo.sql").read_text()
assert len(re.findall(r"'DEMO26-[0-9]{4}'", data)) == 10
print("10 student records verified")
