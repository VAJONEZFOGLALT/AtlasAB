# Atlas Community Filter Governance

## Overview

Atlas uses a community-maintained filter list to supplement curated filter sources (EasyList, EasyPrivacy, etc.). This document defines the governance model for reviewing, accepting, and managing community filter contributions, handling false positives, preventing abuse, and ensuring the community list remains trustworthy.

---

## 1. Community Filter Contribution Review Process

### 1.1 Submission Channels
Contributions are accepted via:
- **GitHub pull requests** to the `community-filters` repository
- **In-extension report tool** (Feature 5) which auto-generates GitHub issues
- **Dedicated community forum** for discussion before formal submission

### 1.2 Review Pipeline
Each submission goes through a 4-stage review:

| Stage | Description | Owner | Target |
|-------|-------------|-------|--------|
| **Triage** | Validate format, deduplicate, check for obvious abuse | Automated bot + moderator | < 24 hours |
| **Safety** | Check rule scope, confirm no known site breakage | Automated sandbox + moderator | < 48 hours |
| **Confidence** | Assess telemetry backing, assign confidence score | Automated scoring engine | < 72 hours |
| **Promotion** | Merge into community list at appropriate confidence level | Moderator | < 1 week |

### 1.3 Rule Format Validation
All contributions must be valid uBO-compatible filter syntax. The automated triage bot rejects:
- Malformed or unparseable rules
- Rules exceeding 500 characters
- Rules targeting internal/non-routable IPs (10.x, 172.16.x, 192.168.x, 127.x)
- Rules containing JavaScript URLs or `data:` URIs as blocking targets
- Rules with overly broad `*` domains without `$domain=` restrictions

---

## 2. False Positive Reporting & Handling

### 2.1 Reporting
Users can report false positives through:
- **In-extension "Report Issue" button** (auto-filled with URL, extension version, browser info)
- **GitHub issues** using the `false-positive` template
- **Community forum** dedicated `#false-positives` channel

### 2.2 SLA
| Priority | Response Time | Resolution Target |
|----------|---------------|-------------------|
| **Critical** (site completely broken) | 4 hours | 24 hours |
| **High** (major feature broken) | 24 hours | 72 hours |
| **Medium** (minor cosmetic issue) | 72 hours | 1 week |
| **Low** (preference/edge case) | 1 week | 2 weeks |

### 2.3 Verification
1. Moderator reproduces the issue using provided URL, browser, and extension version
2. If confirmed, the offending rule is immediately **soft-disabled** (removed from community list but preserved in a quarantine list)
3. A notification is sent to the original contributor
4. The rule is either fixed and re-promoted, or permanently removed after 14 days of no fix

### 2.4 Automatic Rollback Triggers
A rule is automatically soft-disabled if:
- **3+ unique false positive reports** within 48 hours of promotion
- **1+ critical false positive report** (site completely broken) from a trusted reporter
- **Automated regression test** detects a new failure on a reference site (top-1000 Alexa list)

---

## 3. Preventing Malicious Submissions

### 3.1 Reputation System
Each contributor has a reputation score based on:
- Number of accepted rules (positive)
- Number of rejected/spam rules (negative)
- Number of confirmed false positives caused (negative)
- Account age and verified email

| Tier | Threshold | Privileges |
|------|-----------|------------|
| **New** | 0 contributions | Rules held for 24-hour review before promotion |
| **Established** | 10+ accepted rules | Rules progress directly to stage 3 review |
| **Trusted** | 50+ accepted rules + < 2% FP rate | Rules auto-promoted at confidence level 3 after 12-hour cool-off |
| **Moderator** | Appointed | Full bypass of automated checks |

### 3.2 Abuse Detection
Automated checks flag submissions that:
- Target first-party domains (potential anti-adblock circumvention or vendetta)
- Use overly broad match patterns (e.g., `||example.com^` without `$third-party`)
- Match known whitelist or exception patterns
- Are submitted from newly created accounts (< 30 days old) at rates > 5/day
- Contain identical or near-identical content to recently rejected submissions

### 3.3 Ban Policy
- **1st offense** (spam/abuse): Warning + 30-day submission ban
- **2nd offense**: Permanent ban from community submissions
- **Malicious rules** (phishing, malware, tracking injection): Immediate permanent ban + report to relevant authorities

---

## 4. Handling Regional & Cultural Differences

### 4.1 Regional Maintainers
- Each major region (NA, EU, APAC, LATAM, MENA, Africa) has at least one designated moderator
- Regional moderators have authority to approve/reject rules specific to their region
- Global moderators arbitrate cross-region conflicts

### 4.2 Cultural Sensitivity Considerations
- Rules targeting government/censorship domains require approval from two regional moderators
- Cookie notice blocking follows local consent laws (GDPR, ePrivacy, CCPA, LGPD, etc.)
- Rules that affect accessibility features must be flagged and reviewed by an accessibility specialist

### 4.3 Language Support
- Filter comments and descriptions should be in English
- Rule domain patterns can target any TLD or language
- Community discussions are conducted in English with machine translation support

---

## 5. Rollback Process for Bad Rules

### 5.1 Immediate Rollback (Emergency)
1. A moderator or automated system marks a rule as `BAD`
2. The rule is removed from the community list and added to the `quarantine` list within 5 minutes
3. The change is pushed to all Atlas clients on the next update cycle (max 3 hours)
4. An incident report is filed documenting:
   - Rule ID and original contribution
   - Reason for rollback
   - Impact assessment (estimated users affected)
   - Fix or permanent removal decision

### 5.2 Scheduled Rollback (Non-Urgent)
1. Rule is flagged for review during next moderation cycle
2. Reviewed within 72 hours
3. If confirmed bad:
   - Removed from community list
   - Contributor is notified with explanation
   - Fixed version can be resubmitted

### 5.3 Versioning & Audit Trail
- Every change to the community list is versioned and timestamped
- A public changelog shows: rule added/removed/modified, by whom, and reason
- Rolled-back rules are preserved in the audit trail for at least 90 days

---

## 6. Confidence Threshold for Rule Promotion

### 6.1 Confidence Scoring
Each rule is assigned a confidence score (0-100) based on:

| Factor | Weight | Notes |
|--------|--------|-------|
| Contributor reputation | 25% | Based on tier (see §3.1) |
| Telemetry backing | 30% | Number of unique users who flagged this domain |
| Domain reputation | 20% | Known tracker domains score higher |
| Age of domain | 15% | Newly registered domains (< 6 months) penalized |
| Rule specificity | 10% | More specific selectors/patterns score higher |

### 6.2 Promotion Thresholds

| Confidence Score | Action |
|-----------------|--------|
| 0 - 29 | Rejected automatically |
| 30 - 49 | Requires manual moderator approval |
| 50 - 69 | Auto-promoted to community list (canary: 5% of users) |
| 70 - 89 | Auto-promoted to community list (beta: 25% of users) |
| 90 - 100 | Auto-promoted to community list (stable: 100% of users) |

### 6.3 Graduated Rollout
Rules promoted at lower confidence levels are initially served to a subset of users:
- **Canary**: Opt-in beta testers only
- **Beta**: Users who opted into early updates
- **Stable**: All users

If no false positive reports are received within:
- 24 hours at canary → promote to beta
- 72 hours at beta → promote to stable

---

## 7. Conflict Resolution

### 7.1 Types of Conflicts
| Conflict Type | Example | Resolution |
|--------------|---------|-----------|
| **Contradictory rules** | Two rules: one blocks `example.com`, another allows it | Most specific rule wins; if equal specificity, most recent with highest confidence wins |
| **Competing popular filters** | Ad blocking vs. anti-adblock circumvention | Explicit opt-in for anti-circumvention filters |
| **Regional vs. global** | A tracker is acceptable in region A but blocked in region B | Regional overrides stored separately; global default wins when no regional rule exists |
| **Site breakage vs. privacy** | Blocking a tracker breaks site functionality | Site-specific exception rule is created; tracker remains blocked for other contexts |

### 7.2 Escalation Ladder
1. **Contributor level**: Two contributors discuss and reach consensus on PR comments
2. **Moderator level**: If no consensus, a moderator makes a binding decision
3. **Panel level**: If the decision is contested, a panel of 3 moderators (one from each of 3 different regions) votes — majority wins
4. **Project lead**: Final appeal, reserved for existential/philosophical disagreements

### 7.3 Tie-Breaking
In moderator panel votes:
- If a panel splits 2-1, the majority decision stands
- If a panel splits 1-1-1 (three different opinions), the decision that most closely aligns with the project's stated privacy principles wins
- The project lead's vote is used only when the panel cannot reach a majority

---

## 8. Moderation Team Structure

### 8.1 Roles
| Role | Responsibilities | Appointment |
|------|-----------------|-------------|
| **Project Lead** | Final authority, strategic direction, architecture decisions | Founder |
| **Core Moderators** | Review contributions, handle false positives, manage releases | Appointed by project lead, max 5 |
| **Regional Moderators** | Review region-specific rules, represent local interests | Appointed by core moderators, max 2 per region |
| **Trusted Contributors** | Auto-promotion privileges, can flag rules for review | Earned via reputation system |
| **Bot Moderators** | Automated triage, validation, confidence scoring | Maintained by core team |

### 8.2 Code of Conduct
All moderators and contributors must adhere to:
- Be respectful and constructive in all communications
- Make decisions based on data, not personal preference
- Disclose any conflicts of interest
- Maintain confidentiality of security-related discussions

### 8.3 Moderation Transparency
- All moderation decisions (except security-sensitive) are publicly logged
- Monthly transparency report published with:
  - Number of contributions reviewed
  - Number accepted/rejected
  - Number of false positives handled
  - Number of abuse actions taken
  - Current moderator roster

---

## 9. User Notification of Community List Changes

### 9.1 Notification Channels
Users are notified of community list changes through:
- **In-extension toast notification** when rules are updated (configurable)
- **Dashboard changelog view** showing recent additions/removals
- **Weekly digest email** (opt-in) summarizing changes
- **GitHub releases** for the community list repository

### 9.2 What We Notify About
| Change Type | Notification | Medium |
|------------|-------------|--------|
| New rules added | Brief summary count | Dashboard badge |
| Rules removed | Reason for removal | Dashboard changelog |
| False positive fix | "X issue resolved" | Toast + dashboard |
| Bulk update | Summary statistics | All channels |
| Emergency rollback | Immediate alert with details | Toast + email |

### 9.3 Opt-Out
Users can:
- Disable community list entirely in Settings
- Opt out of change notifications while keeping the list active
- View changes before accepting them (opt-in manual update mode)

---

## 10. Handling Site Breakage Due to Community Rules

### 10.1 Immediate User-Facing Response
When a community rule causes site breakage:
1. User clicks "Report Issue" in the popup or dashboard
2. The issue auto-fills: URL, extension version, browser info, and issue type "Broken Site"
3. A temporary site-specific exception is created (pauses applicable rules for that domain for 24 hours)
4. The report is filed as a GitHub issue with priority "Critical"

### 10.2 Moderator Response
1. Confirmation and reproduction (see §2.3.1)
2. Rule modification: narrow the rule scope (e.g., add domain restrictions)
3. If modification is not possible: remove the rule
4. Notify the original contributor
5. If the breakage was caused by an overly broad rule, add a regression test

### 10.3 Compensation for Site Owners
Site owners can:
- Submit an official whitelist request via a verified domain email
- Provide evidence that the rule causes significant breakage
- Request expedited review (48-hour SLA)

### 10.4 Regression Testing
The community filter test suite must include:
- Top 500 global websites (monthly updated)
- Top 50 sites per region (NA, EU, APAC, LATAM, MENA, Africa)
- Regression tests for all previously reported false positives
- Automated screenshots comparing before/after rule application

---

## 11. Telemetry Governance

### 11.1 What Telemetry Is Collected
Optional telemetry (opt-in only) includes:
- Anonymized domain counts of blocked requests (no full URLs)
- Aggregated false positive reports
- Extension version and OS/platform
- Rule match statistics (which rules fired, aggregated)

### 11.2 What Telemetry Is NOT Collected
- Full URLs or page titles
- Personally identifiable information (PII)
- IP addresses
- Browsing history or patterns
- Form data, cookies, or passwords

### 11.3 Opt-In Requirements
- Telemetry is off by default
- Users must explicitly opt in during onboarding or via Settings
- Opt-in can be revoked at any time
- Telemetry data is deleted after 90 days

### 11.4 Telemetry Usage
Telemetry is used exclusively for:
- Rule confidence scoring (see §6)
- Identifying false positives
- Improving filter effectiveness
- Performance optimization

---

## Document Version

**Version**: 1.0.0
**Last Updated**: 2026-07-17
**Status**: Draft for community review
