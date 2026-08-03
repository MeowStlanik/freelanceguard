"""Deterministic tests for FreelanceGuard's consensus, evidence and refund helpers.

The contract imports GenLayer runtime types that are unavailable in a plain Python
process. These tests extract the pure helper functions and constants from the
contract AST, then execute them in isolation.
"""

from __future__ import annotations

import ast
import hashlib
from pathlib import Path
import typing


CONTRACT_PATH = Path(__file__).parents[1] / "contracts" / "freelance_guard.py"
HELPER_NAMES = {
    "_clean_text",
    "_all_requirement_lines",
    "_split_requirements",
    "_number_requirements",
    "_sha256_hex",
    "_spec_digest",
    "_proof_tag",
    "_split_urls",
    "_invalid_url_reason",
    "_normalize_evidence",
    "_content_fingerprint",
    "_bundle_digest",
    "_empty_evidence",
    "_normalize_score",
    "_canonical_vector",
    "_vector_counts",
    "_vector_ids",
    "_citation_line",
    "_compose_reasoning",
    "_derive_outcome",
    "_review_result",
    "_normalize_evaluation",
    "_is_valid_evaluation",
    "_decision_bucket",
    "_evaluations_agree",
    "_refund_not_before",
}
CONSTANT_PREFIXES = (
    "STATUS_",
    "VERDICT_",
    "PHASE_",
    "MAX_",
    "CHALLENGE_",
    "REVIEW_",
    "SCORE_",
    "FINGERPRINT_",
    "DIGEST_",
    "CONSENSUS_",
    "LABEL_",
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
    namespace: dict[str, typing.Any] = {"typing": typing, "hashlib": hashlib}
    exec(compile(module, str(CONTRACT_PATH), "exec"), namespace)
    return namespace


H = _load_helpers()


def _evidence(
    *,
    sources: list[str] | None = None,
    fingerprint: str = "fp-a",
    digest: str = "digest-a",
    chars: int = 1200,
    truncated: bool = False,
    authorship_bound: bool = True,
) -> dict[str, typing.Any]:
    return {
        "sources": sources if sources is not None else ["https://example.com/work"],
        "fingerprint": fingerprint,
        "digest": digest,
        "chars": chars,
        "truncated": truncated,
        "authorship_bound": authorship_bound,
    }


def _evaluation(
    score: int,
    vector: str,
    requirement_count: int,
    **evidence_kwargs: typing.Any,
) -> dict[str, typing.Any]:
    return H["_normalize_evaluation"](
        {"score": score, "criterion_vector": vector, "reasoning": "Narrative."},
        requirement_count,
        _evidence(**evidence_kwargs),
    )


# --- requirements -----------------------------------------------------------


def test_requirement_numbering_is_stable():
    spec = " Build a public landing page. \n\nAdd a tested contact form.\n"
    assert H["_number_requirements"](spec) == (
        "C1: Build a public landing page.\nC2: Add a tested contact form."
    )


def test_requirement_count_is_capped_for_consensus_reliability():
    assert H["MAX_REQUIREMENTS"] == 6
    spec = "\n".join(f"Requirement {index} is observable" for index in range(10))
    assert len(H["_split_requirements"](spec)) == 6
    # The unclipped count is what create_deal rejects on, so a client can never
    # fund an escrow against requirements no validator will evaluate.
    assert len(H["_all_requirement_lines"](spec)) == 10


def test_spec_digest_commits_to_the_numbered_requirements():
    spec_a = "Deploy the public site.\nShip the tested contact form."
    spec_b = "Deploy the public site.\nShip the untested contact form."
    assert H["_spec_digest"](spec_a) == H["_spec_digest"](spec_a + "\n\n")
    assert H["_spec_digest"](spec_a) != H["_spec_digest"](spec_b)
    assert len(H["_spec_digest"](spec_a)) == 64


# --- authorship binding -----------------------------------------------------


def test_proof_tag_binds_deal_parties_and_requirements():
    digest = H["_spec_digest"]("Deploy the site.\nAdd the tests.")
    tag = H["_proof_tag"]("0xCONTRACT", 7, "0xCLIENT", "0xFREELANCER", digest)

    assert tag.startswith("FG-7-")
    assert tag == H["_proof_tag"]("0xcontract", 7, "0xclient", "0xfreelancer", digest)
    assert tag != H["_proof_tag"]("0xCONTRACT", 8, "0xCLIENT", "0xFREELANCER", digest)
    assert tag != H["_proof_tag"]("0xCONTRACT", 7, "0xCLIENT", "0xOTHER", digest)
    assert tag != H["_proof_tag"](
        "0xCONTRACT", 7, "0xCLIENT", "0xFREELANCER", H["_spec_digest"]("Other.\nSpec.")
    )


def test_unbound_artifact_can_never_settle():
    assert H["_derive_outcome"](100, "C1:PASS|C2:PASS", False, False) == (
        "NEEDS_REVIEW",
        0,
    )
    result = _evaluation(96, "C1:PASS|C2:PASS", 2, authorship_bound=False)
    assert result["verdict"] == "NEEDS_REVIEW"
    assert result["criterion_vector"] == "SOURCE:UNKNOWN"
    assert H["_is_valid_evaluation"](result)


# --- evidence bundle --------------------------------------------------------


def test_evidence_bundle_accepts_up_to_three_sources():
    assert H["MAX_EVIDENCE_SOURCES"] == 3
    parsed = H["_split_urls"](
        "https://demo.example.com\n https://github.com/x/y , https://docs.example.com"
    )
    assert parsed == [
        "https://demo.example.com",
        "https://github.com/x/y",
        "https://docs.example.com",
    ]
    assert H["_split_urls"]("https://a.example.com\nhttps://a.example.com") == [
        "https://a.example.com"
    ]


def test_only_public_https_sources_are_accepted():
    assert H["_invalid_url_reason"]("https://example.com/work") == ""
    assert H["_invalid_url_reason"]("http://example.com") != ""
    assert H["_invalid_url_reason"]("https://" + "x" * 600) != ""


def test_content_fingerprint_ignores_volatile_page_chrome():
    body = (
        "FreelanceGuard delivery report. The landing page contains pricing, "
        "frequently asked questions, and a contact section. Analytics documented "
        "in the repository readme. Deployment verified on the public domain."
    )
    first = f"{body}\nViewed 1204 times. Updated 3 hours ago."
    second = f"{body}\nViewed 1211 times. Updated 4 hours ago."
    other = "A completely different deliverable about invoicing spreadsheets only."

    assert H["_content_fingerprint"](first) == H["_content_fingerprint"](second)
    assert H["_content_fingerprint"](first) != H["_content_fingerprint"](other)
    assert H["_content_fingerprint"]("") == ""


def test_bundle_digest_is_order_and_source_sensitive():
    a = H["_bundle_digest"]([("https://a", "1"), ("https://b", "2")])
    b = H["_bundle_digest"]([("https://b", "2"), ("https://a", "1")])
    assert a != b
    assert H["_bundle_digest"]([]) == ""


def test_normalized_evidence_is_whitespace_canonical():
    assert H["_normalize_evidence"]("  a   b \n\n\n\n c  \n", 100) == "a b\n\nc"
    assert H["_normalize_evidence"]("abcdef", 3) == "abc"


def test_truncated_evidence_cannot_reach_a_full_payout():
    assert H["_derive_outcome"](96, "C1:PASS|C2:PASS", True, False) == (
        "FULL_PAYMENT",
        100,
    )
    assert H["_derive_outcome"](96, "C1:PASS|C2:PASS", True, True) == (
        "PARTIAL_PAYMENT",
        75,
    )


# --- payout derivation ------------------------------------------------------


def test_full_payment_requires_all_pass_and_high_score():
    derive = H["_derive_outcome"]
    assert derive(94, "C1:PASS|C2:PASS", True, False) == ("FULL_PAYMENT", 100)
    assert derive(94, "C1:PASS|C2:FAIL", True, False) == ("PARTIAL_PAYMENT", 75)


def test_partial_payment_buckets_are_deterministic():
    derive = H["_derive_outcome"]
    vector = "C1:PASS|C2:FAIL"
    assert derive(80, vector, True, False) == ("PARTIAL_PAYMENT", 75)
    assert derive(60, vector, True, False) == ("PARTIAL_PAYMENT", 50)
    assert derive(40, vector, True, False) == ("PARTIAL_PAYMENT", 25)
    assert derive(10, vector, True, False) == ("REFUND", 0)


def test_unknown_evidence_never_settles():
    verdict, percent = H["_derive_outcome"](99, "C1:PASS|C2:UNKNOWN", True, False)
    assert verdict == "NEEDS_REVIEW"
    assert percent == 0


def test_vector_requires_every_expected_criterion():
    assert H["_canonical_vector"]("C2:FAIL|C1:PASS", 2) == "C1:PASS|C2:FAIL"
    assert H["_canonical_vector"]("C1:PASS", 2) == ""
    assert H["_canonical_vector"]("C1:PASS|C2:MAYBE", 2) == ""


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
        _evidence(),
    )
    assert result["verdict"] == "PARTIAL_PAYMENT"
    assert result["payout_percent"] == 50
    assert result["fail_count"] == 1


def test_malformed_vector_falls_back_to_review():
    result = H["_normalize_evaluation"](
        {"score": 99, "criterion_vector": "looks good", "reasoning": "Malformed."},
        2,
        _evidence(),
    )
    assert result["verdict"] == "NEEDS_REVIEW"
    assert result["criterion_vector"] == "SOURCE:UNKNOWN"
    assert result["unknown_count"] == 2
    assert H["_is_valid_evaluation"](result)


# --- the stored narrative is bound to the endorsed vector -------------------


def test_reasoning_is_prefixed_with_the_criteria_it_may_discuss():
    result = _evaluation(60, "C1:PASS|C2:FAIL|C3:UNKNOWN", 3)
    assert result["reasoning"].startswith("[Failed: C2; Unknown: C3]")
    assert H["_is_valid_evaluation"](result)


def test_a_narrative_about_other_criteria_is_rejected():
    result = _evaluation(60, "C1:PASS|C2:FAIL", 2)
    tampered = dict(result)
    tampered["reasoning"] = "[Failed: C1; Unknown: none] C1 was never delivered."
    assert not H["_is_valid_evaluation"](tampered)


def test_citation_line_covers_the_unreviewable_case():
    assert H["_citation_line"]("SOURCE:UNKNOWN").startswith("[Evidence could not")


# --- the consensus key ------------------------------------------------------


def test_consensus_key_requires_the_exact_criterion_vector():
    leader = _evaluation(82, "C1:PASS|C2:FAIL|C3:PASS", 3)
    validator = _evaluation(79, "C1:FAIL|C2:PASS|C3:PASS", 3)

    # Same payout bucket and same number of failures, different substantive
    # failure: this must no longer be accepted as consensus.
    assert H["_decision_bucket"](leader) == H["_decision_bucket"](validator)
    assert leader["fail_count"] == validator["fail_count"] == 1
    assert not H["_evaluations_agree"](leader, validator)


def test_consensus_key_accepts_score_noise_inside_one_band():
    leader = _evaluation(82, "C1:PASS|C2:FAIL|C3:PASS", 3)
    validator = _evaluation(76, "C1:PASS|C2:FAIL|C3:PASS", 3)
    assert abs(leader["score"] - validator["score"]) <= H["SCORE_TOLERANCE"]
    assert H["_evaluations_agree"](leader, validator)


def test_consensus_key_rejects_different_payout_buckets():
    leader = _evaluation(82, "C1:PASS|C2:FAIL", 2)
    validator = _evaluation(68, "C1:PASS|C2:FAIL", 2)
    assert H["_decision_bucket"](leader) != H["_decision_bucket"](validator)
    assert not H["_evaluations_agree"](leader, validator)


def test_consensus_key_rejects_a_different_evidence_bundle():
    leader = _evaluation(82, "C1:PASS|C2:FAIL", 2)
    other_source = _evaluation(
        82, "C1:PASS|C2:FAIL", 2, sources=["https://example.com/other"]
    )
    other_content = _evaluation(82, "C1:PASS|C2:FAIL", 2, fingerprint="fp-b")
    assert not H["_evaluations_agree"](leader, other_source)
    assert not H["_evaluations_agree"](leader, other_content)


def test_consensus_key_rejects_disagreement_about_evidence_completeness():
    leader = _evaluation(60, "C1:PASS|C2:FAIL", 2)
    validator = _evaluation(60, "C1:PASS|C2:FAIL", 2, truncated=True)
    assert not H["_evaluations_agree"](leader, validator)


def test_consensus_key_ignores_the_leader_only_byte_digest():
    leader = _evaluation(82, "C1:PASS|C2:FAIL", 2, digest="digest-a")
    validator = _evaluation(82, "C1:PASS|C2:FAIL", 2, digest="digest-b")
    assert leader["evidence_digest"] != validator["evidence_digest"]
    assert H["_evaluations_agree"](leader, validator)


def test_consensus_key_names_every_field_it_covers():
    key = H["CONSENSUS_KEY"]
    for clause in (
        "sources:eq",
        "content-fingerprint:eq",
        "authorship-tag:eq",
        "evidence-truncation:eq",
        "criterion-vector:exact",
        "payout-bucket:eq",
        "reasoning:cites-endorsed-vector",
    ):
        assert clause in key
    # The byte-exact digest is deliberately absent: no validator reproduces it.
    assert "evidence-digest" not in key
    assert H["LABEL_LEADER_OBSERVED"] == "LEADER_OBSERVED"


# --- refund protection ------------------------------------------------------


def test_submitted_work_uses_review_gate_instead_of_original_deadline():
    gate = H["_refund_not_before"]
    assert gate("OPEN", 100, 200) == 100
    assert gate("SUBMITTED", 100, 200) == 200
    assert gate("NEEDS_REVIEW", 100, 250) == 250
    assert gate("RESOLVED", 100, 200) == 0
