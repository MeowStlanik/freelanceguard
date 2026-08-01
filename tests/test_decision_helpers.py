"""Deterministic tests for FreelanceGuard's consensus and refund helpers.

The contract imports GenLayer runtime types that are unavailable in a plain Python
process. These tests extract the pure helper functions and constants from the
contract AST, then execute them in isolation.
"""

from __future__ import annotations

import ast
from pathlib import Path
import typing


CONTRACT_PATH = Path(__file__).parents[1] / "contracts" / "freelance_guard.py"
HELPER_NAMES = {
    "_clean_text",
    "_split_requirements",
    "_number_requirements",
    "_normalize_score",
    "_canonical_vector",
    "_vector_counts",
    "_derive_outcome",
    "_review_result",
    "_normalize_evaluation",
    "_is_valid_evaluation",
    "_decision_bucket",
    "_refund_not_before",
}
CONSTANT_PREFIXES = (
    "STATUS_",
    "VERDICT_",
    "MAX_",
    "CHALLENGE_",
    "REVIEW_",
)


def _load_helpers() -> dict[str, typing.Any]:
    tree = ast.parse(CONTRACT_PATH.read_text(encoding="utf-8"))
    selected: list[ast.stmt] = []

    for node in tree.body:
        if isinstance(node, ast.Assign):
            names = [target.id for target in node.targets if isinstance(target, ast.Name)]
            if any(name.startswith(CONSTANT_PREFIXES) for name in names):
                selected.append(node)
        elif isinstance(node, ast.FunctionDef) and node.name in HELPER_NAMES:
            selected.append(node)

    module = ast.Module(body=selected, type_ignores=[])
    namespace: dict[str, typing.Any] = {"typing": typing}
    exec(compile(module, str(CONTRACT_PATH), "exec"), namespace)
    return namespace


H = _load_helpers()


def test_requirement_numbering_is_stable():
    spec = " Build a public landing page. \n\nAdd a tested contact form.\n"
    assert H["_number_requirements"](spec) == (
        "C1: Build a public landing page.\nC2: Add a tested contact form."
    )


def test_requirement_count_is_capped_for_consensus_reliability():
    assert H["MAX_REQUIREMENTS"] == 6
    spec = "\n".join(f"Requirement {index} is observable" for index in range(10))
    assert len(H["_split_requirements"](spec)) == 6


def test_vector_requires_every_expected_criterion():
    assert H["_canonical_vector"]("C2:FAIL|C1:PASS", 2) == "C1:PASS|C2:FAIL"
    assert H["_canonical_vector"]("C1:PASS", 2) == ""
    assert H["_canonical_vector"]("C1:PASS|C2:MAYBE", 2) == ""


def test_full_payment_requires_all_pass_and_high_score():
    derive = H["_derive_outcome"]
    assert derive(94, "C1:PASS|C2:PASS") == ("FULL_PAYMENT", 100)
    assert derive(94, "C1:PASS|C2:FAIL") == ("PARTIAL_PAYMENT", 75)


def test_partial_payment_buckets_are_deterministic():
    derive = H["_derive_outcome"]
    vector = "C1:PASS|C2:FAIL"
    assert derive(80, vector) == ("PARTIAL_PAYMENT", 75)
    assert derive(60, vector) == ("PARTIAL_PAYMENT", 50)
    assert derive(40, vector) == ("PARTIAL_PAYMENT", 25)
    assert derive(10, vector) == ("REFUND", 0)


def test_unknown_evidence_never_settles():
    verdict, percent = H["_derive_outcome"](99, "C1:PASS|C2:UNKNOWN")
    assert verdict == "NEEDS_REVIEW"
    assert percent == 0


def test_model_recommendation_cannot_override_deterministic_mapping():
    result = H["_normalize_evaluation"](
        {
            "verdict": "FULL_PAYMENT",
            "payout_percent": 100,
            "score": 58,
            "criterion_vector": "C1:PASS|C2:FAIL",
            "reasoning": "One requirement is incomplete.",
        },
        2,
    )
    assert result["verdict"] == "PARTIAL_PAYMENT"
    assert result["payout_percent"] == 50
    assert result["fail_count"] == 1


def test_malformed_vector_falls_back_to_review():
    result = H["_normalize_evaluation"](
        {
            "score": 99,
            "criterion_vector": "looks good",
            "reasoning": "Malformed structured output.",
        },
        2,
    )
    assert result["verdict"] == "NEEDS_REVIEW"
    assert result["criterion_vector"] == "SOURCE:UNKNOWN"
    assert result["unknown_count"] == 2
    assert H["_is_valid_evaluation"](result)


def test_consensus_key_uses_bucket_and_fail_count_not_full_vector():
    normalize = H["_normalize_evaluation"]
    leader = normalize(
        {
            "score": 82,
            "criterion_vector": "C1:PASS|C2:FAIL|C3:PASS",
            "reasoning": "C2 is incomplete.",
        },
        3,
    )
    validator = normalize(
        {
            "score": 79,
            "criterion_vector": "C1:FAIL|C2:PASS|C3:PASS",
            "reasoning": "C1 is incomplete.",
        },
        3,
    )
    assert leader["criterion_vector"] != validator["criterion_vector"]
    assert H["_decision_bucket"](leader) == H["_decision_bucket"](validator)
    assert leader["fail_count"] == validator["fail_count"] == 1


def test_consensus_key_rejects_different_payout_buckets():
    normalize = H["_normalize_evaluation"]
    leader = normalize(
        {"score": 82, "criterion_vector": "C1:PASS|C2:FAIL", "reasoning": ""},
        2,
    )
    validator = normalize(
        {"score": 68, "criterion_vector": "C1:PASS|C2:FAIL", "reasoning": ""},
        2,
    )
    assert H["_decision_bucket"](leader) != H["_decision_bucket"](validator)


def test_submitted_work_uses_review_gate_instead_of_original_deadline():
    gate = H["_refund_not_before"]
    assert gate("OPEN", 100, 200) == 100
    assert gate("SUBMITTED", 100, 200) == 200
    assert gate("NEEDS_REVIEW", 100, 250) == 250
    assert gate("RESOLVED", 100, 200) == 0
