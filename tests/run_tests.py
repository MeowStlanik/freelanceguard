"""Minimal dependency-free test runner for the contract helper tests.

The tests are plain functions with Python ``assert`` statements, so installing
pytest is unnecessary for local release checks or CI.
"""

from __future__ import annotations

import importlib.util
from pathlib import Path
import sys
import traceback


def main() -> int:
    test_file = Path(__file__).with_name("test_decision_helpers.py")
    spec = importlib.util.spec_from_file_location("freelanceguard_contract_tests", test_file)
    if spec is None or spec.loader is None:
        print(f"Could not load test module: {test_file}", file=sys.stderr)
        return 2

    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)

    tests = [
        (name, value)
        for name, value in vars(module).items()
        if name.startswith("test_") and callable(value)
    ]
    tests.sort(key=lambda item: item[0])

    failures = 0
    for name, test in tests:
        try:
            test()
            print(f"PASS {name}")
        except Exception:
            failures += 1
            print(f"FAIL {name}", file=sys.stderr)
            traceback.print_exc()

    print(f"\n{len(tests) - failures} passed, {failures} failed")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
