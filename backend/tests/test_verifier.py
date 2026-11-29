import pytest
from app.services.verifier import verifier

def test_extract_numbers():
    # Arabic digits
    assert verifier.extract_numbers("3 days") == [3]
    # Tamil script digits (௩)
    assert verifier.extract_numbers("௩ நாட்கள்") == [3]
    # Spelled-out Tamil words
    assert verifier.extract_numbers("மூன்று நாட்கள்", is_tamil=True) == [3]
    assert verifier.extract_numbers("இரண்டு மாத்திரை", is_tamil=True) == [2]
    # Spelled-out English words
    assert verifier.extract_numbers("two tablets", is_tamil=False) == [2]

def test_detect_negation():
    # Tamil negation
    assert verifier.detect_negation("காய்ச்சல் இல்லை", is_tamil=True) is True
    assert verifier.detect_negation("வாந்தி கிடையாது", is_tamil=True) is True
    assert verifier.detect_negation("காய்ச்சல் இருக்கிறது", is_tamil=True) is False
    # English negation
    assert verifier.detect_negation("no fever", is_tamil=False) is True
    assert verifier.detect_negation("denies chest pain", is_tamil=False) is True
    assert verifier.detect_negation("has high fever", is_tamil=False) is False

def test_verify_turn_pass():
    # Consistent translation
    src = "எனக்கு மூன்று நாட்களாக இடது பக்க தலைவலி இருக்கிறது, காய்ச்சல் இல்லை."
    tgt = "I have had a left-side headache for 3 days, no fever."
    res = verifier.verify_turn(src, tgt, source_lang="ta", target_lang="en")
    assert res["status"] == "PASS"
    assert res["severity"] == "NONE"
    assert len(res["flags"]) == 0

def test_verify_turn_negation_drop_trap():
    # Adversarial: "no fever" accidentally translated as affirmative "has fever"
    src = "எனக்கு மூன்று நாட்களாக தலைவலி இருக்கிறது, காய்ச்சல் இல்லை."
    tgt = "I have had a headache for 3 days, and I have a fever."
    res = verifier.verify_turn(src, tgt, source_lang="ta", target_lang="en")
    assert res["status"] == "FLAGGED"
    assert res["severity"] == "HIGH"
    assert any(f["field"] == "NEGATION" for f in res["flags"])

def test_verify_turn_number_mismatch_trap():
    # Adversarial: 3 days translated as 2 days
    src = "எனக்கு மூன்று நாட்களாக தலைவலி இருக்கிறது."
    tgt = "I have had a headache for 2 days."
    res = verifier.verify_turn(src, tgt, source_lang="ta", target_lang="en")
    assert res["status"] == "FLAGGED"
    assert res["severity"] == "HIGH"
    assert any(f["field"] == "QUANTITY" for f in res["flags"])

def test_verify_turn_body_side_swap_trap():
    # Adversarial: Left knee translated as right knee
    src = "இடது முழங்கால் வலி இருக்கிறது."
    tgt = "I have pain in my right knee."
    res = verifier.verify_turn(src, tgt, source_lang="ta", target_lang="en")
    assert res["status"] == "FLAGGED"
    assert res["severity"] == "HIGH"
    assert any(f["field"] == "BODY_SIDE" for f in res["flags"])


def test_real_conversation_around_ten_no_false_quantity_flag():
    # Reproduces user screenshot: "ஒரு பத்து மணி போல" ("around ten in the morning")
    # Must extract [10] cleanly instead of falsely flagging [1, 10] vs [10].
    src = "இன்னைக்கு காலைலதான்மா விழுந்தேன். காலைல காலைலதான் ஒரு பத்து மணி போல இருக்கும். ஏறிட்டு இருந்தேன். டக்குன்னு வழுக்கிடுச்சு. விழுந்துட்டேன். காலைல வலி இருக்கு."
    tgt = "I fell in this morning. It's around ten in the morning. I was on the climb. I slipped suddenly. I fell. I have pain in my leg."
    res = verifier.verify_turn(src, tgt, source_lang="ta", target_lang="en")
    assert res["status"] == "PASS"
    assert len(res["flags"]) == 0


def test_plural_symptom_no_false_omission_flag():
    src = "காலையிலிருந்து தலைவலியா இருக்கு."
    tgt = "I have been having severe headaches since morning."
    res = verifier.verify_turn(src, tgt, source_lang="ta", target_lang="en")
    assert res["status"] == "PASS"
    assert len(res["flags"]) == 0


def test_right_now_idiom_and_knee_pain_no_false_flags():
    """Verify 'right now' isn't flagged as right body side, and முழங்கால் வலி doesn't collide with leg_pain."""
    res_doc = verifier.verify_turn(
        "Are you currently taking any medicines?",
        "Are you taking any tablets or medicine right now?",
        source_lang="en",
        target_lang="en",
    )
    assert res_doc["status"] == "PASS"
    assert res_doc["flags"] == []

    res_knee = verifier.verify_turn(
        "இரண்டு வாரமாக இடது முழங்கால் வலி அதிகமாக இருக்கிறது.",
        "I have severe left knee pain for two weeks.",
        source_lang="ta",
        target_lang="en",
    )
    assert res_knee["status"] == "PASS"
    assert res_knee["flags"] == []

