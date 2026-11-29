import re
import json
from pathlib import Path
from typing import Dict, Any, List, Tuple
from app.core.config import settings

class VerificationEngine:
    def __init__(self, dictionary_path: Path = settings.DICTIONARY_PATH):
        with open(dictionary_path, "r", encoding="utf-8") as f:
            self.dict_data = json.load(f)
            
        self.tamil_digits = self.dict_data["numerals"]["tamil_digits"]
        self.tamil_words = self.dict_data["numerals"]["tamil_words"]
        self.english_words = self.dict_data["numerals"]["english_words"]
        self.tamil_neg_patterns = self.dict_data["negation"]["tamil_patterns"]
        self.english_neg_patterns = self.dict_data["negation"]["english_patterns"]
        self.body_sides = self.dict_data["body_sides"]
        self.temporal_units = self.dict_data["temporal_units"]
        self.symptoms = self.dict_data["symptoms"]
        self.allergies = self.dict_data["allergies"]

    def extract_numbers(self, text: str, is_tamil: bool = False) -> List[int]:
        """Extract all numbers from text, resolving Arabic digits, Tamil numerals, and spelled-out words."""
        numbers: List[int] = []
        if not text:
            return numbers
            
        # 1. Arabic digits
        for match in re.finditer(r"\b\d+\b", text):
            numbers.append(int(match.group()))
            
        # 2. Tamil script digits
        for char in text:
            if char in self.tamil_digits:
                numbers.append(self.tamil_digits[char])
                
        # 3. Spelled-out words
        lower_text = text.lower()
        if is_tamil:
            for word, val in self.tamil_words.items():
                # Word boundary or standalone word in Tamil
                if re.search(rf"(?:^|\s){re.escape(word)}(?:$|\s|[.,!?])", text):
                    numbers.append(val)
        else:
            for word, val in self.english_words.items():
                if re.search(rf"\b{re.escape(word)}\b", lower_text):
                    numbers.append(val)
                    
        return sorted(list(set(numbers)))

    def detect_negation(self, text: str, is_tamil: bool = False) -> bool:
        """Detect negation using Tamil morphological suffixes & keywords or English negative markers."""
        if not text:
            return False
            
        if is_tamil:
            for pat in self.tamil_neg_patterns:
                if pat in text:
                    return True
            return False
        else:
            lower = text.lower()
            for pat in self.english_neg_patterns:
                if re.search(pat, lower):
                    return True
            return False

    def extract_body_sides(self, text: str, is_tamil: bool = False) -> List[str]:
        """Extract directional body side qualifiers (left, right, bilateral)."""
        found_sides = set()
        lower = text.lower()
        if not is_tamil:
            # Ignore idiomatic English phrases where 'right' / 'left' are not anatomical laterality
            lower = re.sub(
                r"\b(right\s+now|right\s+away|right\s+after|right\s+before|all\s+right|that'?s\s+right|quite\s+right)\b",
                " ",
                lower,
            )
        for side_key, variants in self.body_sides.items():
            check_list = variants["tamil"] if is_tamil else variants["english"]
            for term in check_list:
                if is_tamil:
                    if term in text:
                        found_sides.add(side_key)
                else:
                    if re.search(rf"\b{re.escape(term)}\b", lower):
                        found_sides.add(side_key)
        return sorted(list(found_sides))

    def extract_symptoms(self, text: str, is_tamil: bool = False) -> List[str]:
        """Extract standardized symptom keys matching the clinical dictionary."""
        found = set()
        lower = text.lower()
        for sym_key, variants in self.symptoms.items():
            check_list = variants["tamil"] if is_tamil else variants["english"]
            tamil_haystack = text.replace("முழங்கால்", " ") if (is_tamil and sym_key == "leg_pain") else text
            for term in check_list:
                if is_tamil:
                    if term in tamil_haystack:
                        found.add(sym_key)
                else:
                    if re.search(rf"\b{re.escape(term)}(?:s|es)?\b", lower):
                        found.add(sym_key)
        return sorted(list(found))

    def extract_allergies(self, text: str, is_tamil: bool = False) -> List[str]:
        """Extract allergy markers."""
        found = set()
        lower = text.lower()
        for allergy_key, variants in self.allergies.items():
            check_list = variants["tamil"] if is_tamil else variants["english"]
            for term in check_list:
                if is_tamil:
                    if term in text:
                        found.add(allergy_key)
                else:
                    if re.search(rf"\b{re.escape(term)}\b", lower):
                        found.add(allergy_key)
        return sorted(list(found))

    def verify_turn(
        self,
        source_text: str,
        target_text: str,
        source_lang: str = "ta",
        target_lang: str = "en"
    ) -> Dict[str, Any]:
        """
        Deterministic comparison of medical details between source and translated output.
        Returns validation status, severity level, flags, and extracted entities.
        """
        is_src_tamil = (source_lang == "ta")
        is_tgt_tamil = (target_lang == "ta")

        # 1. Extract Entities
        src_numbers = self.extract_numbers(source_text, is_tamil=is_src_tamil)
        tgt_numbers = self.extract_numbers(target_text, is_tamil=is_tgt_tamil)

        src_negation = self.detect_negation(source_text, is_tamil=is_src_tamil)
        tgt_negation = self.detect_negation(target_text, is_tamil=is_tgt_tamil)

        src_sides = self.extract_body_sides(source_text, is_tamil=is_src_tamil)
        tgt_sides = self.extract_body_sides(target_text, is_tamil=is_tgt_tamil)

        src_symptoms = self.extract_symptoms(source_text, is_tamil=is_src_tamil)
        tgt_symptoms = self.extract_symptoms(target_text, is_tamil=is_tgt_tamil)

        src_allergies = self.extract_allergies(source_text, is_tamil=is_src_tamil)
        tgt_allergies = self.extract_allergies(target_text, is_tamil=is_tgt_tamil)

        flags: List[Dict[str, str]] = []
        severity = "NONE"

        # 2. Negation Check (CRITICAL)
        if src_negation != tgt_negation:
            flags.append({
                "field": "NEGATION",
                "severity": "HIGH",
                "message": "Yes/No meaning may differ between Tamil and English — please confirm directly with the patient."
            })
            severity = "HIGH"

        # 3. Number / Quantity Check (CRITICAL)
        if set(src_numbers) != set(tgt_numbers):
            src_str = ", ".join(str(n) for n in src_numbers) if src_numbers else "none"
            tgt_str = ", ".join(str(n) for n in tgt_numbers) if tgt_numbers else "none"
            flags.append({
                "field": "QUANTITY",
                "severity": "HIGH",
                "message": f"Number or timing check: Tamil mentioned {src_str}, English translated as {tgt_str}. Please confirm with the patient."
            })
            severity = "HIGH"

        # 4. Body Side Check (HIGH)
        if set(src_sides) != set(tgt_sides):
            src_str = ", ".join(src_sides) if src_sides else "unspecified"
            tgt_str = ", ".join(tgt_sides) if tgt_sides else "unspecified"
            flags.append({
                "field": "BODY_SIDE",
                "severity": "HIGH",
                "message": f"Body side check: Tamil noted {src_str}, English noted {tgt_str}. Confirm affected side."
            })
            severity = "HIGH"

        # 5. Symptom Check (MEDIUM)
        missing_symptoms = set(src_symptoms) - set(tgt_symptoms)
        if missing_symptoms:
            readable = ", ".join(s.replace("_", " ") for s in sorted(missing_symptoms))
            flags.append({
                "field": "SYMPTOM",
                "severity": "MEDIUM",
                "message": f"'{readable}' was mentioned in Tamil and may have translated differently — please confirm with the patient."
            })
            if severity != "HIGH":
                severity = "MEDIUM"

        # 6. Allergy Check (HIGH)
        missing_allergies = set(src_allergies) - set(tgt_allergies)
        if missing_allergies:
            readable = ", ".join(sorted(missing_allergies))
            flags.append({
                "field": "ALLERGY",
                "severity": "HIGH",
                "message": f"Allergy reference ({readable}) may be unclear — please verify directly with the patient."
            })
            severity = "HIGH"

        status = "FLAGGED" if flags else "PASS"

        return {
            "status": status,
            "severity": severity,
            "flags": flags,
            "extracted_entities": {
                "source": {
                    "numbers": src_numbers,
                    "negation": src_negation,
                    "body_sides": src_sides,
                    "symptoms": src_symptoms,
                    "allergies": src_allergies
                },
                "target": {
                    "numbers": tgt_numbers,
                    "negation": tgt_negation,
                    "body_sides": tgt_sides,
                    "symptoms": tgt_symptoms,
                    "allergies": tgt_allergies
                }
            }
        }

verifier = VerificationEngine()
