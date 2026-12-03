---
title: Security Vulnerabilities - Detailed Breakdown
date: 2026-01-23
status: current
---

# Security Vulnerabilities - Detailed Breakdown

## Summary

**Total:** 28 vulnerabilities  
**Critical:** 2  
**High:** 5  
**Moderate:** 8  
**Low:** 13  

---

## 🔴 Critical Vulnerabilities (2)

### 1. form-data < 2.5.4
**Severity:** CRITICAL  
**CVE:** GHSA-fjxv-7rqg-78g4  
**Issue:** Uses unsafe random function for choosing boundary  
**Affected:** request → testrail-api  
**Fix Available:** ❌ No (request is deprecated)  

**Impact:** Predictable boundary values could lead to security issues

**Recommendation:**
- Replace testrail-api with direct API calls using superagent
- Or accept the risk (low likelihood of exploitation in test environment)

---

### 2. request (all versions)
**Severity:** CRITICAL (downgraded from moderate due to dependencies)  
**CVE:** GHSA-p8p7-x288-28g6  
**Issue:** Server-Side Request Forgery vulnerability  
**Affected:** testrail-api  
**Fix Available:** ❌ No (package is deprecated)  

**Impact:** SSRF vulnerability, but limited in test context

**Recommendation:**
- Same as above - replace testrail-api
- Package is deprecated and unmaintained

---

## 🟠 High Vulnerabilities (5)

### 3. lodash <= 4.17.21
**Severity:** HIGH  
**CVEs:** 
- GHSA-35jh-r3h4-6jhm (Command Injection)
- GHSA-29mw-wpgm-hmr9 (ReDoS)
- GHSA-xxjr-mmjv-4gpg (Prototype Pollution)

**Current Version:** 4.17.19  
**Fix Available:** ✅ Yes → 4.17.23  

**Fix:**
```bash
npm update lodash@latest
```

---

### 4. moment 2.18.0 - 2.29.3
**Severity:** HIGH  
**CVE:** GHSA-wc69-rhjr-hc9g  
**Issue:** Inefficient Regular Expression Complexity (ReDoS)  
**CVSS Score:** 7.5  

**Current Version:** 2.29.2  
**Fix Available:** ✅ Yes → 2.30.1  

**Fix:**
```bash
npm update moment@latest
```

---

### 5. qs < 6.14.1
**Severity:** HIGH  
**CVE:** GHSA-6rw7-vpxm-498p  
**Issue:** arrayLimit bypass allows DoS via memory exhaustion  
**CVSS Score:** 7.5  
**Affected:** request → testrail-api  
**Fix Available:** ❌ No (via deprecated request)  

**Recommendation:** Replace testrail-api

---

### 6. validator <= 13.15.20
**Severity:** HIGH  
**CVEs:**
- GHSA-9965-vmph-33xx (URL validation bypass)
- GHSA-vghf-hv5q-vc2g (Incomplete filtering)

**CVSS Score:** 7.5  
**Fix Available:** ✅ Yes  

**Fix:**
```bash
npm audit fix
```

---

### 7. jws < 3.2.3
**Severity:** HIGH  
**CVE:** GHSA-869p-cjfg-cm3x  
**Issue:** Improperly Verifies HMAC Signature  
**CVSS Score:** 7.5  
**Fix Available:** ✅ Yes  

**Fix:**
```bash
npm audit fix
```

---

## 🟡 Moderate Vulnerabilities (8)

### 8. ajv < 6.12.3
**Severity:** MODERATE  
**CVE:** GHSA-v88g-cgmw-v5xw  
**Issue:** Prototype Pollution  

**Current Version:** 6.10.2  
**Fix Available:** ✅ Yes → 6.12.6  

**Fix:**
```bash
npm update ajv@latest
```

---

### 9. js-yaml < 3.14.2 || >= 4.0.0 < 4.1.1
**Severity:** MODERATE  
**CVE:** GHSA-mh29-5h37-fv8m  
**Issue:** Prototype pollution in merge (<<)  
**CVSS Score:** 5.3  
**Fix Available:** ✅ Yes  

**Fix:**
```bash
npm audit fix
```

---

### 10. nanoid < 3.3.8
**Severity:** MODERATE  
**CVE:** GHSA-mwcw-c2x4-8c55  
**Issue:** Predictable results when given non-integer values  
**CVSS Score:** 4.3  
**Affected:** mocha  
**Fix Available:** ✅ Yes  

**Fix:**
```bash
npm audit fix
```

---

### 11. serialize-javascript 6.0.0 - 6.0.1
**Severity:** MODERATE  
**CVE:** GHSA-76p7-773f-r4q5  
**Issue:** Cross-site Scripting (XSS)  
**CVSS Score:** 5.4  
**Affected:** mocha  
**Fix Available:** ✅ Yes  

**Fix:**
```bash
npm audit fix
```

---

### 12. tough-cookie < 4.1.3
**Severity:** MODERATE  
**CVE:** GHSA-72xf-g2v4-qvf3  
**Issue:** Prototype Pollution  
**CVSS Score:** 6.5  
**Affected:** request → testrail-api  
**Fix Available:** ❌ No (via deprecated request)  

---

### 13. xml2js < 0.5.0
**Severity:** MODERATE  
**CVE:** GHSA-776f-qx25-q3cc  
**Issue:** Prototype pollution  
**CVSS Score:** 5.3  

**Current Version:** 0.4.23  
**Fix Available:** ✅ Yes → 0.6.2 (breaking change)  

**Fix:**
```bash
npm install xml2js@latest
```

---

### 14. mocha 8.2.0 - 10.5.2
**Severity:** MODERATE  
**Issue:** Depends on vulnerable diff, nanoid, serialize-javascript  
**Fix Available:** ✅ Yes  

**Note:** Already using 10.2.0 which is in vulnerable range, but fixes available for dependencies

**Fix:**
```bash
npm audit fix
```

---

### 15. testrail-api (all versions)
**Severity:** MODERATE  
**Issue:** Depends on deprecated request package  
**Fix Available:** ❌ No  

**Recommendation:** Replace with direct API calls

---

## 🟢 Low Vulnerabilities (13)

### AWS SDK v3 Related (9 vulnerabilities)

All related to defense-in-depth enhancement for region parameter:

16. **@smithy/config-resolver < 4.4.0**
17. **@aws-sdk/client-ssm 3.363.0 - 3.721.0**
18. **@aws-sdk/client-sso 3.363.0 - 3.721.0**
19. **@aws-sdk/client-sts 3.363.0 - 3.721.0**
20. **@aws-sdk/credential-provider-ini 3.388.0 - 3.501.0**
21. **@aws-sdk/credential-provider-node 3.388.0 - 3.501.0**
22. **@aws-sdk/credential-provider-sso 3.363.0 - 3.721.0**
23. **@aws-sdk/token-providers 3.388.0 - 3.501.0**
24. **@smithy/util-defaults-mode-node <= 3.0.34**

**CVE:** GHSA-6475-r3vj-m8vf  
**CVSS Score:** 3.7  
**Fix Available:** ✅ Yes → Update to 3.975.0  

**Fix:**
```bash
npm update @aws-sdk/client-ssm@latest
```

---

### 25. aws-sdk >= 2.0.1
**Severity:** LOW  
**CVE:** GHSA-j965-2qgj-vjmq  
**Issue:** Should add validation to region parameter or migrate to v3  
**CVSS Score:** 3.7  
**Fix Available:** ⚠️ Breaking change (downgrade to 1.18.0)  

**Recommendation:** Migrate to AWS SDK v3 completely

---

### 26. brace-expansion 1.0.0 - 1.1.11
**Severity:** LOW  
**CVE:** GHSA-v6h2-p8h4-qcjw  
**Issue:** Regular Expression Denial of Service  
**CVSS Score:** 3.1  
**Fix Available:** ✅ Yes  

**Fix:**
```bash
npm audit fix
```

---

### 27. diff < 4.0.4 || >= 5.0.0 < 5.2.2
**Severity:** LOW  
**CVE:** GHSA-73rr-hh4g-fpgx  
**Issue:** Denial of Service in parsePatch and applyPatch  
**Affected:** mocha, sinon  
**Fix Available:** ✅ Yes  

**Fix:**
```bash
npm audit fix
```

---

### 28. moment-timezone 0.1.0 - 0.5.34
**Severity:** LOW  
**CVE:** GHSA-56x4-j7p9-fcf9  
**Issue:** Command Injection  

**Current Version:** 0.5.33  
**Fix Available:** ✅ Yes → 0.5.48  

**Fix:**
```bash
npm update moment-timezone@latest
```

---

## Quick Fix Commands

### Auto-Fix (Safe Updates)
```bash
npm audit fix
```

This will fix:
- brace-expansion
- diff
- js-yaml
- jws
- nanoid
- serialize-javascript
- validator
- mocha dependencies

---

### Manual Updates Required
```bash
# Update lodash
npm update lodash@latest

# Update moment
npm update moment@latest

# Update moment-timezone
npm update moment-timezone@latest

# Update ajv
npm update ajv@latest

# Update AWS SDK v3
npm update @aws-sdk/client-ssm@latest

# Update xml2js (breaking change - test after)
npm install xml2js@latest
```

---

## Cannot Be Fixed (5 vulnerabilities)

These require replacing the testrail-api package:

1. **form-data** (critical) - via request
2. **request** (critical) - deprecated package
3. **qs** (high) - via request
4. **tough-cookie** (moderate) - via request
5. **testrail-api** (moderate) - depends on request

**Options:**

### Option A: Replace testrail-api
```javascript
// Create custom TestRail client using superagent
const superagent = require('superagent');

class TestRailClient {
  constructor(host, user, password) {
    this.host = host;
    this.auth = Buffer.from(`${user}:${password}`).toString('base64');
  }

  async addResultsForCases(runId, results) {
    return superagent
      .post(`${this.host}/index.php?/api/v2/add_results_for_cases/${runId}`)
      .set('Authorization', `Basic ${this.auth}`)
      .set('Content-Type', 'application/json')
      .send({ results });
  }
}
```

### Option B: Accept the Risk
- Vulnerabilities are in test framework, not production code
- Limited exposure in controlled test environment
- Monitor for updates to testrail-api

---

## Priority Action Plan

### Week 1 (2-3 hours)
```bash
# Run auto-fix
npm audit fix

# Manual updates
npm update lodash@latest
npm update moment@latest
npm update moment-timezone@latest
npm update ajv@latest
npm update @aws-sdk/client-ssm@latest

# Test everything still works
npm run smoke
```

### Week 2 (4-6 hours)
```bash
# Update xml2js (test for breaking changes)
npm install xml2js@latest
npm test

# Consider replacing testrail-api
# (if critical vulnerabilities are unacceptable)
```

---

## After Fixes

Expected result:
- **Before:** 28 vulnerabilities (2 critical, 5 high, 8 moderate, 13 low)
- **After auto-fix + manual:** ~5 vulnerabilities (0 critical, 0 high, 5 moderate via testrail-api)
- **After replacing testrail-api:** 0 vulnerabilities

---

## Summary

**Fixable:** 23 vulnerabilities (82%)  
**Requires package replacement:** 5 vulnerabilities (18%)  
**Estimated fix time:** 2-6 hours  
**Risk level after fixes:** LOW  

Most vulnerabilities can be fixed with simple updates. The remaining 5 are all related to the deprecated `request` package used by `testrail-api`.
