import re


def extract_legal_entities(text: str):
    """
    Extract legal entities using RULE-BASED + AI approach.
    
    Rules:
    1. PARTIES: Extract names before "...Plaintiff" or "...Defendant"
    2. COURT: Extract line starting with "IN THE COURT OF"
    3. DATES: Extract "Date of Judgment" and any date patterns (dd Month yyyy)
    4. ACTS & SECTIONS: Extract valid legal sections only (e.g., Section 73, Section 34)
    
    IMPORTANT: If entities exist in document, NEVER return "Not Found"
    """
    acts = []
    sections = []
    courts = []
    dates = []
    parties = []

    try:
        # PARTIES: Extract names before "...Plaintiff" or "...Defendant"
        # Look for specific patterns in the document
        lines = text.split('\n')
        for i, line in enumerate(lines):
            line = line.strip()
            if '...Plaintiff' in line or '...Defendant' in line:
                # Look backwards to find the name (typically 2-4 lines above)
                for j in range(max(0, i-5), i):
                    name_line = lines[j].strip()
                    # Skip lines that look like addresses or relationships
                    if (name_line and 
                        not re.match(r'^S/o|^D/o|^W/o|^Resident of|^Hyderabad,|^Telangana', name_line) and
                        re.match(r'^(?:Mr\.|Mrs\.|Ms\.)?\s*[A-Z][a-z]+ [A-Z][a-z]+', name_line)):
                        parties.append(name_line)
                        break
        
        # Fallback patterns
        party_patterns = [
            r"([A-Z][a-z]+ [A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\s*\.\.\.\s*Plaintiff",
            r"([A-Z][a-z]+ [A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\s*\.\.\.\s*Defendant",
            r"([A-Z][A-Za-z.&' -]+?)\s*v\.?\s+([A-Z][A-Za-z.&' -]+)",
        ]
        for pattern in party_patterns:
            party_matches = re.findall(pattern, text, flags=re.IGNORECASE | re.MULTILINE)
            for match in party_matches:
                if isinstance(match, tuple):
                    parties.extend([m.strip() for m in match if m.strip()])
                else:
                    parties.append(match.strip())
        
        # Remove duplicates
        parties = list(set(parties))

        # COURT: Extract full court names from the TOP of the document
        # Look for specific court name patterns at the beginning
        court_patterns = [
            r"(IN THE COURT OF[A-Z\s,]+?)(?:\n\n|\n[A-Z]|\n\d)",
            r"(BEFORE THE HON'BLE[A-Z\s,]+?)(?:\n\n|\n[A-Z]|\n\d)",
            r"(HIGH COURT OF[A-Z\s,]+?)(?:\n\n|\n[A-Z]|\n\d)",
            r"(SUPREME COURT OF INDIA)",
            r"(DISTRICT COURT[A-Z\s,]+?)(?:\n\n|\n[A-Z]|\n\d)",
            r"(CIVIL COURT[A-Z\s,]+?)(?:\n\n|\n[A-Z]|\n\d)",
            r"(SESSIONS COURT[A-Z\s,]+?)(?:\n\n|\n[A-Z]|\n\d)",
            r"(MAGISTRATE COURT[A-Z\s,]+?)(?:\n\n|\n[A-Z]|\n\d)",
        ]
        
        # Only look at the first 20 lines for court names (as per rule 1)
        lines = text.split('\n')
        first_20_lines = '\n'.join(lines[:20])
        
        for pattern in court_patterns:
            court_matches = re.findall(pattern, first_20_lines, flags=re.IGNORECASE | re.MULTILINE)
            for match in court_matches:
                cleaned_court = match.strip()
                # Ensure it's a meaningful court name (rule 5)
                if (len(cleaned_court) > 10 and 
                    any(word in cleaned_court.upper() for word in ['COURT', 'SUPREME', 'HIGH', 'DISTRICT', 'CIVIL', 'SESSIONS', 'MAGISTRATE'])):
                    courts.append(cleaned_court)

        # DATES: Extract "Date of Judgment" and date patterns
        date_patterns = [
            r"Date of Judgment[:\s]*([0-9]{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\s+[0-9]{4})",
            r"Pronounced in open Court on this ([0-9]{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\s+[0-9]{4})",
            r"([0-9]{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\s+[0-9]{4})",  # dd Month yyyy
            r"([0-9]{1,2}[-/][0-9]{1,2}[-/][0-9]{2,4})",  # dd/mm/yyyy or dd-mm-yyyy
        ]
        for pattern in date_patterns:
            date_matches = re.findall(pattern, text, flags=re.IGNORECASE)
            for match in date_matches:
                dates.append(match.strip())
        
        # Remove duplicates
        dates = list(set(dates))

        # ACTS & SECTIONS: Extract valid legal sections only
        # Look for patterns like "Section 73", "Section 34", etc.
        section_pattern = r"Section\s+(\d+[A-Za-z]?)"
        section_matches = re.findall(section_pattern, text, flags=re.IGNORECASE)
        for match in section_matches:
            clean_section = f"Section {match.strip()}"
            if clean_section not in sections:
                sections.append(clean_section)

        # Also extract acts
        act_patterns = [
            r"([A-Z][A-Za-z ]+ Act,? ?\d{4})",
            r"\b(Indian Penal Code)\b",
            r"\b(Code of Criminal Procedure)\b",
            r"\b(Criminal Law Amendment Act,? ?\d{4})\b",
            r"\b([A-Za-z ]+ Act,? \d{4})\b",
            r"Section\s+\d+[A-Za-z]?\s+of\s+([A-Z][A-Za-z ]+ Act,? ?\d{4})",
        ]
        for pattern in act_patterns:
            act_matches = re.findall(pattern, text, flags=re.IGNORECASE)
            for match in act_matches:
                cleaned_act = match.strip()
                if cleaned_act and cleaned_act not in acts:
                    acts.append(cleaned_act)
        
        # If no specific acts found, try to extract from section references
        if not acts:
            act_from_section = re.search(r"Section\s+\d+[A-Za-z]?\s+of\s+([A-Z][A-Za-z ]+ Act,? ?\d{4})", text, flags=re.IGNORECASE)
            if act_from_section:
                acts.append(act_from_section.group(1).strip())
        
        # Clean up the act field - return the first valid act or empty string
        primary_act = ""
        if acts:
            # Find the first act that looks complete (has "Act" and year)
            for act in acts:
                if "Act" in act and any(char.isdigit() for char in act):
                    # Clean up any partial matches
                    if act.startswith("of "):
                        act = act[3:]
                    primary_act = act
                    break
            # If none found, just use the first one
            if not primary_act:
                primary_act = acts[0]

    except Exception as e:
        print(f"Entity extraction error: {e}")

    # IMPORTANT: If entities exist in document, NEVER return "Not Found"
    # Return empty arrays instead
    return {
        "act": primary_act,
        "sections": sections if sections else [],
        "courts": courts if courts else [],
        "dates": dates if dates else [],
        "parties": parties if parties else [],
    }
