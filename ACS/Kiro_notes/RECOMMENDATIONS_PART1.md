# Code Review & Improvement Recommendations

**Project:** QaAuto-Fedramp-ACS  
**Date:** January 27, 2026  
**Status:** Post-Migration Review

---

## Executive Summary

After completing security updates, faker migration, and AJV fixes, here are the next recommended improvements organized by priority and impact.

**Current Code Quality Score:** 85/100  
**Target Score:** 95/100

---

## 🔴 HIGH PRIORITY (Next Sprint)

### 1. Migrate from AWS SDK v2 to v3

**Current Issue:**
```json
"aws-sdk": "2.1459.0"  // Deprecated, maintenance mode
```

**Impact:** Security vulnerabilities, no new features, larger bundle size

**Recommendation:**
```bash
npm uninstall aws-sdk
npm install @aws-sdk/client-cloudwatch-logs
```

**Files to Update:**
- `helpers/aws/index.js`
- `helpers/aws/cwl.js`
- `helpers/aws/ssm.js`

**Migration Example:**
```javascript
// OLD (v2)
const AWS = require('aws-sdk');
const cwl = new AWS.CloudWatchLogs();

// NEW (v3)
const { CloudWatchLogsClient, PutLogEventsCommand } = require('@aws-sdk/client-cloudwatch-logs');
const client = new CloudWatchLogsClient({ region: 'us-gov-west-1' });
```

**Effort:** 4-6 hours  
**Risk:** Medium (requires testing)

---

### 2. Separate Dev Dependencies

**Current Issue:** All packages in `dependencies`, bloating production installs

**Recommendation:**
Move test/dev tools to `devDependencies`:
- mocha, chai, sinon
- eslint, prettier
- mochawesome
- nyc (coverage)
- husky, lint-staged

**Benefits:**
- Faster production installs
- Smaller Docker images
- Clearer dependency purpose

**Effort:** 1 hour  
**Risk:** Low

---

### 3. Update Deprecated Packages

**Critical Updates Needed:**
```json
"superagent": "5.1.0"     → "10.2.2+"  // Security & features
"sinon": "9.2.1"          → "18.0.0+"  // Latest stable
"eslint": "7.32.0"        → "8.57.0"   // No longer supported
"babel-eslint": "10.1.0"  → Remove or use @babel/eslint-parser
```

**Effort:** 2-3 hours  
**Risk:** Medium (may require code changes)

---
