# Dependency Updates

## Deprecated Packages to Update

### Critical (Security/Deprecated)

1. **faker** (v4.1.0) → **@faker-js/faker** (v8.4.1)
   - `faker` is deprecated and unmaintained
   - Replace with `@faker-js/faker` v8.x (CommonJS compatible)
   ```bash
   npm uninstall faker
   npm install @faker-js/faker@8.4.1
   ```
   - Update imports: `const faker = require('faker')` → `const { faker } = require('@faker-js/faker')`
   - Note: v10+ is ESM-only, use v8.x for CommonJS projects

2. **request** (v2.88.2) → Remove (already using superagent)
   - `request` is deprecated
   - Already using `superagent` for HTTP requests
   ```bash
   npm uninstall request
   ```

3. **babel-eslint** (v10.1.0) → **@babel/eslint-parser** (latest)
   - `babel-eslint` is deprecated
   ```bash
   npm uninstall babel-eslint
   npm install --save-dev @babel/eslint-parser @babel/core
   ```
   - Update `.eslintrc.json`: `"parser": "@babel/eslint-parser"`

4. **url-parse** (v1.4.7) → Use Node.js built-in URL
   - Has security vulnerabilities
   - Node.js has built-in URL parsing
   ```bash
   npm uninstall url-parse
   ```
   - Replace: `const UrlParse = require('url-parse')` → `const { URL } = require('url')`

5. **uuid** (v3.4.0) → **uuid** (v9.x)
   - Very old version, update to latest
   ```bash
   npm install uuid@latest
   ```
   - Update imports: `const uuid = require('uuid/v4')` → `const { v4: uuid } = require('uuid')`

### High Priority (Outdated)

6. **moment** (v2.29.2) → Consider **date-fns** or **dayjs**
   - Moment is in maintenance mode
   - For new code, consider date-fns or dayjs
   - Keep for now if heavily used, but plan migration

7. **lodash** (v4.17.19) → **lodash** (v4.17.21)
   - Update to latest v4
   ```bash
   npm install lodash@latest
   ```

8. **dotenv** (v8.1.0) → **dotenv** (v16.x)
   ```bash
   npm install dotenv@latest
   ```

9. **mocha** (v9.2.2) → **mocha** (v10.x)
   ```bash
   npm install mocha@latest
   ```

10. **chai** (v4.3.6) → **chai** (v4.x latest)
    ```bash
    npm install chai@latest
    ```

### Medium Priority

11. **eslint** (v7.18.0) → **eslint** (v8.x)
    ```bash
    npm install eslint@latest
    ```

12. **superagent** (v5.1.0) → **superagent** (v8.x)
    ```bash
    npm install superagent@latest
    ```

13. **aws-sdk** (v2.1115.0) → Already using **@aws-sdk/client-ssm** (v3)
    - Migrate remaining v2 usage to v3
    - Eventually remove aws-sdk v2

14. **config** (v3.3.8) → **config** (v3.x latest)
    ```bash
    npm install config@latest
    ```

### Low Priority (Working but old)

15. **winston** (v3.3.3) → **winston** (v3.x latest)
16. **fs-extra** (v7.0.1) → **fs-extra** (v11.x)
17. **cross-env** (v6.0.3) → **cross-env** (v7.x)
18. **del** (v3.0.0) → **del** (v7.x)
19. **delay** (v3.1.0) → **delay** (v5.x)

## Packages to Remove (Unused or Redundant)

- **request** - Deprecated, using superagent
- **path** - Built into Node.js
- **qaauto-iris-tester**: "file:" - Self-reference, likely unnecessary
- **jest** - Not using Jest, using Mocha
- **sinon** / **sinon-chai** - Check if actually used
- **proxyquire** - Check if actually used
- **safe-eval** - Security risk, check if needed

## Update Commands (Safe Batch)

```bash
# Remove deprecated/unused
npm uninstall faker request babel-eslint url-parse jest path qaauto-iris-tester

# Install replacements
npm install @faker-js/faker @babel/eslint-parser @babel/core

# Update to latest compatible versions
npm install uuid@latest lodash@latest dotenv@latest
npm install mocha@latest chai@latest eslint@latest
npm install superagent@latest config@latest winston@latest
npm install fs-extra@latest cross-env@latest

# Update AWS SDK (if needed)
npm install @aws-sdk/client-ssm@latest
```

## Post-Update Tasks

1. Update imports for faker:
   ```javascript
   // Old
   const faker = require('faker');
   
   // New
   const { faker } = require('@faker-js/faker');
   ```

2. Update .eslintrc.json:
   ```json
   {
     "parser": "@babel/eslint-parser",
     "parserOptions": {
       "requireConfigFile": false
     }
   }
   ```

3. Update uuid imports:
   ```javascript
   // Old
   const uuid = require('uuid/v4');
   
   // New
   const { v4: uuidv4 } = require('uuid');
   ```

4. Test thoroughly after updates:
   ```bash
   npm run lint
   npm run test:smoke
   ```

## Security Audit

After updates, run:
```bash
npm audit
npm audit fix
```

## Notes

- Test each batch of updates separately
- Check for breaking changes in major version updates
- Update one category at a time (deprecated → high → medium → low)
- Run tests after each batch
