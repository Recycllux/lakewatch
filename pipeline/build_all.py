"""Rebuild everything in order: schemas, geometry, sample data, then validate.

Run:  python pipeline/build_all.py
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import build_geometry  # noqa: E402
import build_schemas  # noqa: E402
import make_sample_data  # noqa: E402
import validate_data  # noqa: E402

if __name__ == "__main__":
    for step in (build_schemas, build_geometry, make_sample_data):
        print(f"== {step.__name__}")
        step.main()
    print("== validate_data")
    sys.exit(validate_data.main())
